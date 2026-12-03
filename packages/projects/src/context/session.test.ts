import { expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { projectSnapshot } from "../browser";
import { createLocalProject, ownerProject } from "../service";
import { projectFixture } from "../fixtures";
import { openContext } from "./index";
import { projectSessionNotice } from "./session";

test("a session in a project folder gets the pointer at start and commits its handoff at stop", async () => {
  const f = projectFixture();
  try {
    const notice = (event: string) =>
      projectSessionNotice({ ...f.context, event, cwd: f.root, session: "Codex session live-1234abcd" });
    expect(notice("SessionStart")).toContain("Read project.md first");
    expect(notice("UserPromptSubmit")).toBeNull();
    const { directory } = openContext({ ...f.context, projectId: f.project.id });
    writeFileSync(path.join(directory, "sessions/handoff.md"), "Next: totals.\n");
    expect(notice("Stop")).toBeNull();
    const subject = Bun.spawnSync(["git", "-C", directory, "log", "-1", "--format=%s"]).stdout.toString().trim();
    expect(subject).toBe("Handoff from Codex session live-1234abcd");
  } finally {
    f.remove();
  }
});

test("a session that starts in a folder of two projects hears both, joins neither, and commits each handoff", async () => {
  const f = projectFixture();
  try {
    const other = createLocalProject({ ...f.context, input: { ...f.input, name: "Shop admin", goal: "Build the admin" } });
    const lead = f.handle("lead");
    const output = JSON.stringify(await lead.hook("SessionStart"));
    expect(output).toContain("Shop admin: Build the admin");
    expect(output).toContain("Shop: Test the cart");
    expect(output).toContain("Ask the owner which project");
    expect(output).not.toContain("invitation");
    for (const id of [f.project.id, other.project.id]) {
      const view = projectSnapshot.parse(await ownerProject({ ...f.context, id, input: { operation: "read" } }));
      expect(view.seats.every((seat) => seat.liveId === null)).toBe(true);
    }
    const directories = [f.project.id, other.project.id].map((projectId) => openContext({ ...f.context, projectId }).directory);
    for (const directory of directories) writeFileSync(path.join(directory, "sessions/handoff.md"), "Next: totals.\n");
    projectSessionNotice({ ...f.context, event: "Stop", cwd: f.root, session: "Claude Code" });
    for (const directory of directories)
      expect(Bun.spawnSync(["git", "-C", directory, "log", "-1", "--format=%s"]).stdout.toString().trim()).toBe("Handoff from Claude Code");
  } finally {
    f.remove();
  }
});
