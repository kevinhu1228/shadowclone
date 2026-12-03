import { expect, test } from "bun:test";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";

test("project create prints a short summary, --json prints the record, and open returns with a working address", async () => {
  const home = await realpath(await mkdtemp(path.join(os.tmpdir(), "project-commands-")));
  const cwd = path.join(home, "shop");
  await mkdir(cwd);
  async function command(args: string[]) {
    const child = Bun.spawn([process.execPath, path.join(import.meta.dir, "main.ts"), ...args], {
      cwd,
      env: { HOME: home, PATH: process.env.PATH, CODEX_HOME: path.join(home, ".codex"), CLAUDE_CONFIG_DIR: path.join(home, ".claude") },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [exitCode, output, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    return { exitCode, output: output.trim(), error: error.trim() };
  }
  try {
    const created = await command(["project", "create", "Shop", "Sell gear"]);
    expect(created.exitCode).toBe(0);
    const [first, second, third] = created.output.split("\n");
    expect(first).toMatch(/^Created the project "Shop" \([0-9a-f-]{36}\)\.$/);
    expect(second).toBe("Lead: Claude Code. Workers: worker (Codex).");
    expect(third).toBe('Open it with: shadowclone project open "Shop"');
    const projectId = /\(([0-9a-f-]{36})\)/.exec(first ?? "")?.[1] ?? "";
    expect(created.output).not.toContain("{");

    const record = await command(["project", "create", "Kiosk", "Sell tickets", "--worker", "mcp", "--worker", "codex", "--json"]);
    const parsed = z
      .object({ project: z.object({ name: z.string() }), seats: z.array(z.object({ role: z.string(), engine: z.string() })) })
      .parse(JSON.parse(record.output));
    expect(parsed.project.name).toBe("Kiosk");
    expect(parsed.seats.map((seat) => `${seat.role}:${seat.engine}`)).toEqual(["lead:claude", "worker:mcp", "worker-2:codex"]);

    const wrongFlag = await command(["project", "open", "--no-browser"]);
    expect(wrongFlag.exitCode).not.toBe(0);
    expect(wrongFlag.error).toContain("Unknown flag --no-browser. To start the server without a browser, use --no-open.");
    expect(wrongFlag.error).not.toContain("invalid_format");

    const wrongName = await command(["project", "open", "Cart"]);
    expect(wrongName.error).toContain('No project is named "Cart".');

    const opened = await command(["project", "open", "shop", "--no-open"]);
    try {
      expect(opened.exitCode).toBe(0);
      const address = /^Open your local projects: (\S+)$/m.exec(opened.output)?.[1] ?? "";
      expect(address).toContain(`/projects?id=${projectId}#`);
      expect((await fetch(address.split("#")[0] ?? "")).status).toBe(200);
    } finally {
      Bun.spawnSync(["pkill", "-f", `serve-page ${projectId}`]);
    }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}, 30_000);
