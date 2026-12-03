import { expect, test } from "bun:test";
import path from "node:path";
import { projectSnapshot } from "./browser";
import { summarizeContext } from "./context";
import { switchProjects } from "./context/switch";
import { projectFixture } from "./fixtures";
import { joinProject, noThreadText, resumeProject } from "./join";

test("a session that runs project join takes a worker seat, the lead hears it, and the project keeps its thread", async () => {
  const f = projectFixture();
  try {
    const session = f.handle("worker");
    await session.hook("SessionStart");
    const environment = { CODEX_THREAD_ID: session.sessionId };
    const note = await joinProject({ ...f.context, query: "shop", cwd: f.root, environment });
    expect(note).toContain('shadowclone project "Shop"');
    expect(note).toContain("invitation scproject_");
    const view = projectSnapshot.parse(await f.owner({ operation: "read" }));
    expect(view.seats.find((seat) => seat.liveId === session.id)?.role).toBe("worker");
    expect(view.events.filter((entry) => entry.kind === "update").map((entry) => entry.text)).toEqual([
      `Codex joined as worker in ${path.basename(f.root)}.`,
    ]);
    expect(summarizeContext({ ...f.context, projectId: f.project.id }).threads).toEqual([
      expect.objectContaining({ engine: "codex", threadId: session.sessionId, folder: f.root, resume: `codex resume ${session.sessionId}` }),
    ]);
    expect(await joinProject({ ...f.context, query: "Shop", cwd: f.root, environment })).toContain("already has a seat");
  } finally {
    f.remove();
  }
});

test("project join refuses a thread that live sessions never saw, an agent with no thread id, and projects that are off", async () => {
  const f = projectFixture();
  try {
    const unseen = { CLAUDE_CODE_SESSION_ID: crypto.randomUUID() };
    await expect(joinProject({ ...f.context, query: "Shop", cwd: f.root, environment: unseen })).rejects.toThrow("have not seen this thread");
    await expect(joinProject({ ...f.context, query: "Shop", cwd: f.root, environment: {} })).rejects.toThrow(noThreadText);
    switchProjects({ ...f.context, on: false });
    await expect(joinProject({ ...f.context, query: "Shop", cwd: f.root, environment: unseen })).rejects.toThrow("projects are off");
    const view = projectSnapshot.parse(await f.owner({ operation: "read" }));
    expect(view.seats.every((seat) => seat.liveId === null)).toBe(true);
  } finally {
    f.remove();
  }
});

test("resume by name gives the pointer and records the thread with its resume command", () => {
  const f = projectFixture();
  try {
    const threadId = crypto.randomUUID();
    expect(resumeProject({ ...f.context, query: "SHOP", cwd: f.root, environment: { CLAUDE_CODE_SESSION_ID: threadId } })).toContain("Read project.md first");
    expect(summarizeContext({ ...f.context, projectId: f.project.id }).threads.map((thread) => thread.resume)).toEqual([
      `claude --resume ${threadId}`,
    ]);
    expect(() => resumeProject({ ...f.context, query: "Missing", cwd: f.root, environment: {} })).toThrow('Projects: "Shop"');
  } finally {
    f.remove();
  }
});
