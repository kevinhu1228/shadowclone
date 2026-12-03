import { expect, test } from "bun:test";
import { mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { agentProcess } from "./agentProcess";
import { hookContext, hookInput, temporaryHome } from "./fixtures";
import { handleLiveHook } from "./hook";
import { liveId } from "./record";
import { listRecords, readRecord } from "./store";

const hookTime = new Date("2026-10-18T12:00:00Z");

test("a session whose agent process stopped lists as ended, and a session whose process runs stays live", async () => {
  const { paths, remove } = await temporaryHome();
  const running = Bun.spawn(["sleep", "30"]);
  const stopped = Bun.spawn(["true"]);
  await stopped.exited;
  try {
    const sessions = [
      { sessionId: crypto.randomUUID(), pid: running.pid },
      { sessionId: crypto.randomUUID(), pid: stopped.pid },
    ];
    for (const session of sessions)
      await handleLiveHook({
        context: { ...hookContext({ paths }), agentProcess: () => session.pid },
        input: hookInput("SessionStart", { session_id: session.sessionId }),
      });
    const [live, ended] = sessions.map((session) => liveId({ engine: "claude", sessionId: session.sessionId }));
    const states = new Map((await listRecords({ paths, now: hookTime })).map((record) => [record.id, record.state]));
    expect(states.get(live ?? "")).toBe("idle");
    expect(states.get(ended ?? "")).toBe("ended");
    expect((await readRecord({ paths, id: ended ?? "" }))?.state).toBe("ended");
  } finally {
    running.kill();
    await remove();
  }
});

test("a Codex hook takes the outermost codex process above it, so a short codex child never ends the session", async () => {
  const folder = await realpath(await mkdtemp(path.join(os.tmpdir(), "agent-process-")));
  try {
    const codex = path.join(folder, "codex");
    await symlink("/bin/sh", codex);
    const probe = path.join(folder, "probe.ts");
    await writeFile(
      probe,
      `import { agentProcess } from ${JSON.stringify(path.join(import.meta.dir, "agentProcess.ts"))};\nconsole.log(JSON.stringify({ found: agentProcess({ engine: "codex", environment: {} }) }));\n`,
    );
    const inner = `${codex} -c '${process.execPath} ${probe}; true'`;
    const outer = Bun.spawn([codex, "-c", `${inner}; true`], { stdout: "pipe" });
    const output = await new Response(outer.stdout).text();
    await outer.exited;
    expect(z.object({ found: z.number() }).parse(JSON.parse(output)).found).toBe(outer.pid);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("a Claude Code hook takes its process from CLAUDE_PID and ignores a value that is not a process id", () => {
  expect(agentProcess({ engine: "claude", environment: { CLAUDE_PID: "4242" } })).toBe(4242);
  expect(agentProcess({ engine: "claude", environment: { CLAUDE_PID: "not a number" } })).toBeNull();
});
