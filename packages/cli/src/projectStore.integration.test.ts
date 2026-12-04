import { expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

test("a project command that cannot write the store names the folder and the sandbox, and exits with an error", async () => {
  const home = await realpath(await mkdtemp(path.join(os.tmpdir(), "project-store-cli-")));
  const store = path.join(home, ".shadowclone", "projects");
  await mkdir(store, { recursive: true, mode: 0o700 });
  await chmod(store, 0o500);
  try {
    const child = Bun.spawn([process.execPath, path.join(import.meta.dir, "main.ts"), "project", "create", "Shop", "Sell gear"], {
      cwd: home,
      env: { HOME: home, PATH: process.env.PATH ?? "", CODEX_HOME: path.join(home, ".codex"), CLAUDE_CONFIG_DIR: path.join(home, ".claude") },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [exitCode, error] = await Promise.all([child.exited, new Response(child.stderr).text()]);
    expect(exitCode).not.toBe(0);
    expect(error).toContain("shadowclone cannot write to ~/.shadowclone/projects (EACCES).");
    expect(error).toContain("A sandbox can block this folder.");
  } finally {
    await chmod(store, 0o700);
    await rm(home, { recursive: true, force: true });
  }
}, 30_000);
