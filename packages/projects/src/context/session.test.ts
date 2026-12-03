import { expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { projectSnapshot } from "../browser";
import { createLocalProject, ownerProject } from "../service";
import { projectFixture } from "../fixtures";
import { openContext } from "./index";

test("a session that starts in a project folder hears nothing about the project, and its handoff is still committed", async () => {
  const f = projectFixture();
  try {
    const session = f.handle("worker");
    for (const event of ["SessionStart", "UserPromptSubmit"]) {
      const output = JSON.stringify(await session.hook(event));
      expect(output).not.toContain("Shop");
      expect(output).not.toContain("project.md");
    }
    const { directory } = openContext({ ...f.context, projectId: f.project.id });
    writeFileSync(path.join(directory, "sessions/handoff.md"), "Next: totals.\n");
    await session.hook("Stop");
    const subject = Bun.spawnSync(["git", "-C", directory, "log", "-1", "--format=%s"]).stdout.toString().trim();
    expect(subject).toBe(`Handoff from codex session ${session.id}`);
  } finally {
    f.remove();
  }
});

test("a session that starts in a folder of two projects hears neither and joins neither", async () => {
  const f = projectFixture();
  try {
    const other = createLocalProject({ ...f.context, input: { ...f.input, name: "Shop admin", goal: "Build the admin" } });
    const output = JSON.stringify(await f.handle("lead").hook("SessionStart"));
    expect(output).not.toContain("Shop admin");
    expect(output).not.toContain("Test the cart");
    for (const id of [f.project.id, other.project.id]) {
      const view = projectSnapshot.parse(await ownerProject({ ...f.context, id, input: { operation: "read" } }));
      expect(view.seats.every((seat) => seat.liveId === null)).toBe(true);
    }
  } finally {
    f.remove();
  }
});
