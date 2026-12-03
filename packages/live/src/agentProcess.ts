import path from "node:path";
import type { LiveEngine } from "./record";

const ancestorDepth = 6;

function parentAndName(pid: number): { readonly parent: number; readonly name: string } | null {
  const ps = Bun.which("ps");
  if (!ps) return null;
  const result = Bun.spawnSync([ps, "-o", "ppid=,comm=", "-p", String(pid)], { timeout: 500 });
  const match = /^\s*(\d+)\s+(.+)$/.exec(result.stdout.toString().trim());
  if (result.exitCode !== 0 || !match) return null;
  return { parent: Number(match[1]), name: path.basename(match[2] ?? "") };
}

function outermostAncestorNamed(options: { readonly name: string; readonly start: number }): number | null {
  let pid = options.start;
  let outermost: number | null = null;
  for (let depth = 0; depth < ancestorDepth && pid > 1; depth++) {
    const entry = parentAndName(pid);
    if (!entry) break;
    if (entry.name === options.name) outermost = pid;
    pid = entry.parent;
  }
  return outermost;
}

export function agentProcess(options: {
  readonly engine: LiveEngine;
  readonly environment: Readonly<Record<string, string | undefined>>;
}): number | null {
  if (options.engine === "codex") return outermostAncestorNamed({ name: "codex", start: process.ppid });
  const pid = Number(options.environment.CLAUDE_PID);
  return Number.isInteger(pid) && pid > 1 ? pid : null;
}

export function processRuns(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "EPERM";
  }
}
