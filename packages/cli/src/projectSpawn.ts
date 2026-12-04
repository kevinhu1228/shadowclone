import { spawnWorker, type ProjectContext, type SpawnedWorker } from "@shadowclone/projects";
import { z } from "zod";

export const spawnUsage =
  'Lead only: project lead <project> | project spawn claude|codex "<task>" [--background] [--folder <directory>]';

const workerEngine = z.enum(["claude", "codex"]);

function spawnFlags(args: readonly string[]) {
  const positional: string[] = [];
  let background = false;
  let folder = process.cwd();
  for (let index = 0; index < args.length; index++) {
    const arg = args[index] ?? "";
    if (arg === "--background") background = true;
    else if (arg === "--folder") {
      const value = args[++index];
      if (!value) throw new Error(spawnUsage);
      folder = value;
    } else if (arg.startsWith("--")) throw new Error(spawnUsage);
    else positional.push(arg);
  }
  const [engine, task, ...extra] = positional;
  const parsed = workerEngine.safeParse(engine);
  if (!parsed.success || !task?.trim() || extra.length) throw new Error(spawnUsage);
  return { engine: parsed.data, task: task.trim(), background, folder };
}

function spawnedText(worker: SpawnedWorker): string {
  const engineName = worker.engine === "claude" ? "Claude Code" : "Codex";
  if (worker.log)
    return `Started ${worker.role} (${engineName}) in the background. Its output goes to ${worker.log}. It reports to project chat, and you get a note when it ends.`;
  return `Started ${worker.role} (${engineName}) in tmux. The owner can watch it with: tmux attach -t ${worker.terminal}. It reports to project chat, and you get a note when it ends.`;
}

export async function projectSpawnCommand(options: { readonly context: ProjectContext; readonly args: readonly string[] }): Promise<void> {
  const worker = await spawnWorker({ ...options.context, ...spawnFlags(options.args), environment: process.env });
  console.log(spawnedText(worker));
}
