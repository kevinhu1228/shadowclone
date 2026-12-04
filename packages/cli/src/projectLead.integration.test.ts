import { expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { liveId } from "@shadowclone/live";
import { projectSnapshot } from "@shadowclone/projects/browser";
import { z } from "zod";

const plan = "---\ntitle: Limits\n---\n\n## For you\n\n### Steps\n\n- [ ] Return Retry-After.\n";

const fakeCodex = `#!/bin/sh
printf '%s\\n' "$SHADOWCLONE_PROJECT_LAUNCH" "$SHADOWCLONE_PROJECT_TERMINAL" "\${CLAUDE_CODE_SESSION_ID:-none}" "$*" > "$HOME/codex-launch.txt"
`;

async function sandbox() {
  const home = await realpath(await mkdtemp(path.join(os.tmpdir(), "project-lead-cli-")));
  const shop = path.join(home, "shop");
  const bin = path.join(home, "bin");
  await mkdir(shop);
  await mkdir(bin);
  await writeFile(path.join(bin, "codex"), fakeCodex);
  await chmod(path.join(bin, "codex"), 0o755);
  async function command(options: { readonly args: readonly string[]; readonly input?: string; readonly environment?: Record<string, string> }) {
    const child = Bun.spawn([process.execPath, path.join(import.meta.dir, "main.ts"), ...options.args], {
      cwd: shop,
      stdin: new Blob([options.input ?? ""]),
      env: {
        HOME: home,
        PATH: `${bin}:${process.env.PATH ?? ""}`,
        CODEX_HOME: path.join(home, ".codex"),
        CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
        ...options.environment,
      },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [exitCode, output, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    return { exitCode, output: output.trim(), error: error.trim() };
  }
  async function session(options: { readonly engine: "claude" | "codex"; readonly environment?: Record<string, string> }) {
    const sessionId = crypto.randomUUID();
    const input = JSON.stringify({ hook_event_name: "SessionStart", session_id: sessionId, cwd: shop });
    const started = await command({ args: ["live", "hook", options.engine], input, environment: options.environment });
    const variable = options.engine === "claude" ? "CLAUDE_CODE_SESSION_ID" : "CODEX_THREAD_ID";
    return { id: liveId({ engine: options.engine, sessionId }), environment: { [variable]: sessionId }, started };
  }
  async function status(projectId: string) {
    return projectSnapshot.parse(JSON.parse((await command({ args: ["project", "status", projectId, "--json"] })).output));
  }
  return { home, shop, command, session, status, remove: () => rm(home, { recursive: true, force: true }) };
}

const createdRecord = z.object({ project: z.object({ id: z.string() }), lead: z.string() });

test("the session that creates a project becomes its lead, and a session outside it can neither lead nor take a step", async () => {
  const box = await sandbox();
  try {
    await box.command({ args: ["live", "enable"] });
    const creator = await box.session({ engine: "claude" });
    const created = await box.command({ args: ["project", "create", "Shop", "Sell gear", "--json"], environment: creator.environment });
    const record = createdRecord.parse(JSON.parse(created.output));
    expect(record.lead).toContain("This session is the lead of the project.");
    const lead = (await box.status(record.project.id)).seats.find((seat) => seat.role === "lead");
    expect(lead?.liveId).toBe(creator.id);
    expect(lead?.engine).toBe("claude");

    const stranger = await box.session({ engine: "codex" });
    expect(stranger.started.output).toBe("");
    const takeover = await box.command({ args: ["project", "lead", "Shop"], environment: stranger.environment });
    expect(takeover.exitCode).not.toBe(0);
    expect(takeover.error).toContain('A live session holds the lead seat of "Shop".');

    await box.command({ args: ["project", "action", record.project.id, JSON.stringify({ operation: "writeFile", file: "plans/limits.md", text: plan })] });
    const outsideClaim = await box.command({ args: ["project", "claim", "Return Retry"], environment: stranger.environment });
    expect(outsideClaim.exitCode).not.toBe(0);
    expect(outsideClaim.error).toContain("Only a session that holds a seat in the project can take or give back a step.");
    expect((await box.command({ args: ["project", "claim", "Return Retry"], environment: creator.environment })).output).toBe(
      'Claimed "Return Retry-After." in plans/limits.md as lead (Claude Code).',
    );
    expect((await box.status(record.project.id)).seats.filter((seat) => seat.liveId !== null).map((seat) => seat.role)).toEqual(["lead"]);
  } finally {
    await box.remove();
  }
}, 60_000);

test("only the lead starts a worker, the worker takes its seat from the launch, and the limit stops one more", async () => {
  const box = await sandbox();
  try {
    await box.command({ args: ["live", "enable"] });
    const creator = await box.session({ engine: "claude" });
    const created = await box.command({ args: ["project", "create", "Shop", "Sell gear", "--json"], environment: creator.environment });
    const projectId = createdRecord.parse(JSON.parse(created.output)).project.id;
    await box.command({ args: ["project", "action", projectId, JSON.stringify({ operation: "setMaxWorkers", count: 1 })] });

    const stranger = await box.session({ engine: "codex" });
    const refused = await box.command({ args: ["project", "spawn", "codex", "Check the totals"], environment: stranger.environment });
    expect(refused.error).toContain("Only the lead of a project can start a worker.");

    const spawned = await box.command({ args: ["project", "spawn", "codex", "Check the totals", "--background"], environment: creator.environment });
    expect(spawned.output).toStartWith("Started worker (Codex) in the background.");
    await Bun.sleep(500);
    const [nonce = "", terminal = "", leadThread = "", ...argumentLines] = (await readFile(path.join(box.home, "codex-launch.txt"), "utf8")).split("\n");
    expect(terminal).toMatch(/^background-[0-9a-f]{16}$/);
    expect(leadThread).toBe("none");
    expect(argumentLines.join("\n")).toStartWith('exec --skip-git-repo-check You are worker in the shadowclone project "Shop".');
    expect(argumentLines.join("\n")).toContain("Check the totals");

    const worker = await box.session({
      engine: "codex",
      environment: { SHADOWCLONE_PROJECT_LAUNCH: nonce, SHADOWCLONE_PROJECT_TERMINAL: terminal },
    });
    expect(worker.started.output).toContain("This session holds the project worker seat.");
    const seats = (await box.status(projectId)).seats;
    expect(seats.find((seat) => seat.role === "worker")?.liveId).toBe(worker.id);
    expect(seats.find((seat) => seat.role === "worker")?.engine).toBe("codex");

    const overLimit = await box.command({ args: ["project", "spawn", "codex", "Check the tax", "--background"], environment: creator.environment });
    expect(overLimit.error).toContain("The project has reached its worker limit (1 live, limit 1).");
  } finally {
    await box.remove();
  }
}, 60_000);
