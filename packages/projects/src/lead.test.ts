import { expect, test } from "bun:test";
import path from "node:path";
import { projectSnapshot } from "./browser";
import { summarizeContext } from "./context";
import { switchProjects } from "./context/switch";
import { projectFixture } from "./fixtures";
import { leadProject, noThreadText, resumeProject } from "./lead";

test("a session takes the lead seat only after the last lead ended, and the seat takes its engine", async () => {
  const f = projectFixture();
  try {
    const first = f.handle("lead");
    await first.hook("SessionStart");
    const firstEnvironment = { CLAUDE_CODE_SESSION_ID: first.sessionId };
    expect(await leadProject({ ...f.context, query: "shop", cwd: f.root, environment: firstEnvironment })).toContain(
      "This session is the lead of the project.",
    );
    const next = f.handle("worker");
    await next.hook("SessionStart");
    const nextEnvironment = { CODEX_THREAD_ID: next.sessionId };
    await expect(leadProject({ ...f.context, query: "Shop", cwd: f.root, environment: nextEnvironment })).rejects.toThrow(
      'A live session holds the lead seat of "Shop".',
    );
    await first.hook("SessionEnd");
    expect(await leadProject({ ...f.context, query: "Shop", cwd: f.root, environment: nextEnvironment })).toContain("invitation scproject_");
    const view = projectSnapshot.parse(await f.owner({ operation: "read" }));
    expect(view.seats.find((seat) => seat.role === "lead")).toMatchObject({ liveId: next.id, engine: "codex" });
    expect(view.events.filter((entry) => entry.kind === "update").map((entry) => entry.text)).toEqual([
      `Claude Code took the lead seat in ${path.basename(f.root)}.`,
      `Codex took the lead seat in ${path.basename(f.root)}.`,
    ]);
    expect(await leadProject({ ...f.context, query: "Shop", cwd: f.root, environment: nextEnvironment })).toContain(
      "already holds the lead seat",
    );
  } finally {
    f.remove();
  }
});

test("lead refuses a thread that live sessions never saw, an agent with no thread id, and projects that are off", async () => {
  const f = projectFixture();
  try {
    const unseen = { CLAUDE_CODE_SESSION_ID: crypto.randomUUID() };
    await expect(leadProject({ ...f.context, query: "Shop", cwd: f.root, environment: unseen })).rejects.toThrow("have not seen this thread");
    await expect(leadProject({ ...f.context, query: "Shop", cwd: f.root, environment: {} })).rejects.toThrow(noThreadText);
    switchProjects({ ...f.context, on: false });
    await expect(leadProject({ ...f.context, query: "Shop", cwd: f.root, environment: unseen })).rejects.toThrow("projects are off");
    const view = projectSnapshot.parse(await f.owner({ operation: "read" }));
    expect(view.seats.every((seat) => seat.liveId === null)).toBe(true);
  } finally {
    f.remove();
  }
});

test("resume by name gives the pointer and leaves no thread in the project", () => {
  const f = projectFixture();
  try {
    expect(resumeProject({ ...f.context, query: "SHOP" })).toContain("Read project.md first");
    expect(summarizeContext({ ...f.context, projectId: f.project.id }).threads).toEqual([]);
    expect(() => resumeProject({ ...f.context, query: "Missing" })).toThrow('Projects: "Shop"');
  } finally {
    f.remove();
  }
});
