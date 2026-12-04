import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { canonicalPath, projectPaths } from "@shadowclone/core";
import { serveBuildWizard } from "@shadowclone/web";

const idleMilliseconds = 2 * 60 * 60 * 1000;
const unvisitedMilliseconds = 10 * 60 * 1000;
const startMilliseconds = 10_000;
const addressVariable = "SHADOWCLONE_PAGE_ADDRESS_FILE";

async function startedAddress(file: string): Promise<string | null> {
  const deadline = Date.now() + startMilliseconds;
  while (Date.now() < deadline) {
    const address = readFileSync(file, "utf8").trim();
    if (address) return address;
    await Bun.sleep(100);
  }
  return null;
}

export async function openProjectPage(options: { readonly projectId?: string; readonly open: boolean }): Promise<void> {
  const folder = mkdtempSync(path.join(os.tmpdir(), "shadowclone-page-"));
  const file = path.join(folder, "address");
  try {
    writeFileSync(file, "", { mode: 0o600 });
    Bun.spawn([process.execPath, Bun.main, "project", "serve-page", ...(options.projectId ? [options.projectId] : [])], {
      cwd: process.cwd(),
      env: { ...process.env, [addressVariable]: file },
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
      detached: true,
    }).unref();
    const address = await startedAddress(file);
    if (!address) throw new Error("The project page did not start. Run shadowclone project serve-page to see its error.");
    console.log(`Open your local projects: ${address}`);
    console.log("The page runs in the background. It stops 2 hours after its last request.");
    const opener = Bun.which(process.platform === "darwin" ? "open" : "xdg-open");
    if (options.open && opener) await Bun.spawn([opener, address], { stdout: "ignore", stderr: "ignore" }).exited;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

export function serveProjectPage(projectId: string | undefined): void {
  const started = Date.now();
  let lastRequest: number | null = null;
  const page = serveBuildWizard({
    paths: projectPaths,
    cwd: canonicalPath(process.cwd()),
    projects: true,
    projectId,
    onRequest: () => {
      lastRequest = Date.now();
    },
  });
  const file = process.env[addressVariable];
  if (file) writeFileSync(file, page.url, { mode: 0o600 });
  else console.log(`Open your local projects: ${page.url}`);
  const stop = () => {
    page.stop();
    process.exit(0);
  };
  const timer = setInterval(() => {
    const idle = lastRequest === null ? Date.now() - started > unvisitedMilliseconds : Date.now() - lastRequest > idleMilliseconds;
    if (!idle) return;
    clearInterval(timer);
    stop();
  }, 60_000);
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
