import { expect, test } from "bun:test";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";

const plan = "---\ntitle: Limits\n---\n\n## For you\n\n### Steps\n\n- [x] Add the limiter.\n- [ ] Return Retry-After.\n";

test("the owner sees a claim on the board and through MCP, and MCP takes no step for an outside agent", async () => {
  const home = await realpath(await mkdtemp(path.join(os.tmpdir(), "project-board-cli-")));
  const shop = path.join(home, "shop");
  await mkdir(shop);
  async function command(options: { readonly args: readonly string[]; readonly input?: string }) {
    const child = Bun.spawn([process.execPath, path.join(import.meta.dir, "main.ts"), ...options.args], {
      cwd: shop,
      env: { HOME: home, PATH: process.env.PATH, CODEX_HOME: path.join(home, ".codex"), CLAUDE_CONFIG_DIR: path.join(home, ".claude") },
      stdin: new Blob([options.input ?? ""]),
      stdout: "pipe",
      stderr: "pipe",
    });
    const [exitCode, output, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    return { exitCode, output: output.trim(), error: error.trim() };
  }
  try {
    await command({ args: ["project", "create", "Shop", "Sell gear"] });
    const { projectId } = z.object({ projectId: z.string() }).parse(JSON.parse((await command({ args: ["project", "context", "Shop"] })).output));
    await command({ args: ["project", "action", projectId, JSON.stringify({ operation: "writeFile", file: "plans/limits.md", text: plan })] });
    await command({ args: ["project", "action", projectId, JSON.stringify({ operation: "claimStep", plan: "", step: "Return Retry" })] });
    const request = (input: unknown) => ({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "shadowclone_project_context", arguments: input } });
    const board = await command({ args: ["mcp"], input: `${JSON.stringify(request({ operation: "board" }))}\n` });
    expect(board.output).toContain("The owner");
    const claim = await command({ args: ["mcp"], input: `${JSON.stringify(request({ operation: "claim", step: "Return", session: "Codex" }))}\n` });
    expect(claim.output).toContain('"isError":true');
    const outside = await command({ args: ["project", "claim", "Return Retry"] });
    expect(outside.exitCode).not.toBe(0);
    expect(outside.error).toContain("Only a session that holds a seat in the project");
    expect((await command({ args: ["project", "board"] })).output).toBe(
      "[done] Add the limiter. (plans/limits.md)\n[claimed by The owner] Return Retry-After. (plans/limits.md)",
    );
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}, 30_000);
