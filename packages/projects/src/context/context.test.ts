import { expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { createLocalProject } from "../service";
import { projectFixture } from "../fixtures";
import { recordHandoff } from "./index";
import { hereText, projectsHere, resolveProject } from "./here";
import { projectsOffText, switchProjects } from "./switch";

const contextView = z.object({ directory: z.string(), folders: z.array(z.string()), files: z.array(z.string()) });

function lastCommit(directory: string): string {
  return Bun.spawnSync(["git", "-C", directory, "log", "-1", "--format=%s"]).stdout.toString().trim();
}

function folder(name: string): string {
  return realpathSync(mkdtempSync(path.join(os.tmpdir(), `projects-${name}-`)));
}

test("a project starts with its folder as the main folder, and a folder inside it gets the pointer and none of the context text", async () => {
  const f = projectFixture();
  try {
    const view = contextView.parse(await f.owner({ operation: "context" }));
    expect(view.folders).toEqual([f.root]);
    expect(view.files).toEqual(["decisions.md", "instructions.md", "project.md"]);
    const inside = path.join(f.root, "app");
    mkdirSync(inside);
    const here = projectsHere({ ...f.context, cwd: inside });
    expect(here.kind).toBe("one");
    const pointer = hereText(here);
    expect(pointer).toContain(view.directory);
    expect(pointer).toContain('"Shop"');
    expect(pointer).not.toContain(f.input.goal);
  } finally {
    f.remove();
  }
});

test("a folder outside every project gets no pointer", () => {
  const f = projectFixture();
  const outside = folder("outside");
  try {
    expect(projectsHere({ ...f.context, cwd: outside }).kind).toBe("none");
  } finally {
    f.remove();
    rmSync(outside, { recursive: true, force: true });
  }
});

test("two projects can share a folder, and one project can use two folders that are not Git checkouts", async () => {
  const f = projectFixture();
  const api = folder("api");
  try {
    const other = createLocalProject({ ...f.context, input: { ...f.input, name: "Shop admin", goal: "Build the admin" } });
    expect(await f.owner({ operation: "link", folder: api })).toEqual({ folders: [f.root, api] });
    const shared = projectsHere({ ...f.context, cwd: f.root });
    expect(shared.kind === "several" ? shared.matches.map((match) => match.name) : []).toEqual(["Shop admin", "Shop"]);
    expect(hereText(shared)).toContain("Ask the owner which project");
    expect(() => resolveProject({ ...f.context, cwd: f.root })).toThrow("Several shadowclone projects");
    expect(resolveProject({ ...f.context, cwd: f.root, project: "shop admin" }).projectId).toBe(other.project.id);
    const apiHere = projectsHere({ ...f.context, cwd: api });
    expect(apiHere.kind === "one" ? apiHere.view.projectId : null).toBe(f.project.id);
    expect(await f.owner({ operation: "unlink", folder: api })).toEqual({ folders: [f.root] });
    expect(projectsHere({ ...f.context, cwd: api }).kind).toBe("none");
  } finally {
    f.remove();
    rmSync(api, { recursive: true, force: true });
  }
});

test("with projects off, no folder gets a pointer and resolving a project fails", () => {
  const f = projectFixture();
  try {
    switchProjects({ ...f.context, on: false });
    expect(hereText(projectsHere({ ...f.context, cwd: f.root }))).toBe(projectsOffText);
    expect(() => resolveProject({ ...f.context, cwd: f.root, project: "Shop" })).toThrow(projectsOffText);
    switchProjects({ ...f.context, on: true });
    expect(projectsHere({ ...f.context, cwd: f.root }).kind).toBe("one");
  } finally {
    f.remove();
  }
});

test("an owner edit is redacted and committed, and a handoff commits what the agent wrote", async () => {
  const f = projectFixture();
  try {
    const secret = "sk-" + randomBytes(24).toString("hex");
    await f.owner({ operation: "writeFile", file: "plans/cart.md", text: `# Cart\n\nKey: ${secret}\n` });
    const view = contextView.parse(await f.owner({ operation: "context" }));
    expect(readFileSync(path.join(view.directory, "plans/cart.md"), "utf8")).not.toContain(secret);
    expect(lastCommit(view.directory)).toBe("The owner edited plans/cart.md");
    writeFileSync(path.join(view.directory, "sessions/2026-12-02-claude.md"), `Next: the totals. ${secret}\n`);
    expect(recordHandoff({ ...f.context, cwd: f.root, session: "Claude Code" })).toEqual([expect.stringMatching(/^[0-9a-f]{40}$/)]);
    expect(lastCommit(view.directory)).toBe("Handoff from Claude Code");
    expect(readFileSync(path.join(view.directory, "sessions/2026-12-02-claude.md"), "utf8")).not.toContain(secret);
    expect(recordHandoff({ ...f.context, cwd: f.root, session: "Claude Code" })).toEqual([]);
  } finally {
    f.remove();
  }
});

test("the owner cannot read or write outside the project context", async () => {
  const f = projectFixture();
  try {
    for (const file of ["../project.sqlite", ".git/config", "/etc/hosts"])
      await expect(f.owner({ operation: "readFile", file })).rejects.toThrow("inside the project context");
    await expect(f.owner({ operation: "writeFile", file: "../escape.md", text: "x" })).rejects.toThrow(
      "inside the project context",
    );
  } finally {
    f.remove();
  }
});

test("removal keeps a context that has uncommitted edits", async () => {
  const f = projectFixture();
  try {
    const view = contextView.parse(await f.owner({ operation: "context" }));
    await f.owner({ operation: "archive" });
    writeFileSync(path.join(view.directory, "plans/draft.md"), "# Draft\n");
    await expect(f.owner({ operation: "remove", confirm: f.project.id })).rejects.toThrow("uncommitted edits");
    Bun.spawnSync(["git", "-C", view.directory, "clean", "-fdq"]);
    expect(await f.owner({ operation: "remove", confirm: f.project.id })).toEqual({ removed: f.project.id });
  } finally {
    f.remove();
  }
});

test("a link inside the context cannot reach a file outside it", async () => {
  const f = projectFixture();
  try {
    const view = contextView.parse(await f.owner({ operation: "context" }));
    const outsideFile = path.join(f.root, "outside.md");
    writeFileSync(outsideFile, "Outside text\n");
    symlinkSync(outsideFile, path.join(view.directory, "files/link.md"));
    await expect(f.owner({ operation: "readFile", file: "files/link.md" })).rejects.toThrow("inside the project context");
    await expect(f.owner({ operation: "writeFile", file: "files/link.md", text: "x" })).rejects.toThrow("inside the project context");
  } finally {
    f.remove();
  }
});

test("a handoff commit redacts secrets in every text file, not only Markdown", async () => {
  const f = projectFixture();
  try {
    const view = contextView.parse(await f.owner({ operation: "context" }));
    const secret = "sk-" + randomBytes(24).toString("hex");
    writeFileSync(path.join(view.directory, "files/notes.txt"), `Key ${secret}\n`);
    recordHandoff({ ...f.context, cwd: f.root, session: "Codex" });
    const committed = Bun.spawnSync(["git", "-C", view.directory, "show", "HEAD:files/notes.txt"]).stdout.toString();
    expect(committed).not.toContain(secret);
  } finally {
    f.remove();
  }
});
