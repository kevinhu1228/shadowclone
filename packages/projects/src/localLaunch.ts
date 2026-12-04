import { closeSync, mkdirSync, openSync } from "node:fs";
import path from "node:path";
import type { Launch, Launcher } from "./launcher";

const leadIdentityVariables = ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "CLAUDE_CODE_SESSION_ID", "CLAUDE_PID", "CODEX_THREAD_ID"];
const leadTerminalVariables = ["TMUX", "TMUX_PANE", "CMUX_SURFACE_ID", "CMUX_SOCKET_PATH"];

function headlessCommand(options: { readonly agent: string; readonly launch: Launch }): string[] {
  return options.launch.engine === "claude"
    ? [options.agent, "-p", options.launch.prompt]
    : [options.agent, "exec", "--skip-git-repo-check", options.launch.prompt];
}

function launchHeadless(options: { readonly agent: string; readonly launch: Launch; readonly log: string }): void {
  const hidden = new Set([...leadIdentityVariables, ...leadTerminalVariables]);
  const environment = Object.fromEntries(Object.entries(process.env).filter(([name]) => !hidden.has(name)));
  mkdirSync(path.dirname(options.log), { recursive: true, mode: 0o700 });
  const output = openSync(options.log, "a", 0o600);
  try {
    Bun.spawn(headlessCommand(options), {
      cwd: options.launch.root,
      env: {
        ...environment,
        SHADOWCLONE_PROJECT_LAUNCH: options.launch.nonce,
        SHADOWCLONE_PROJECT_TERMINAL: options.launch.terminal,
      },
      stdin: "ignore",
      stdout: output,
      stderr: output,
      detached: true,
    }).unref();
  } finally {
    closeSync(output);
  }
}

async function launchInTmux(options: { readonly agent: string; readonly launch: Launch }): Promise<void> {
  const tmux = Bun.which("tmux");
  if (!tmux) throw new Error("Install tmux to start an agent in a terminal, or start it in the background.");
  const { launch } = options;
  const child = Bun.spawn(
    [
      tmux,
      "new-session",
      "-d",
      "-s",
      launch.terminal,
      "-c",
      launch.root,
      "-e",
      "SHADOWCLONE_PROJECT_LAUNCH=" + launch.nonce,
      "--",
      "env",
      ...leadIdentityVariables.flatMap((name) => ["-u", name]),
      options.agent,
      launch.prompt,
    ],
    { stdout: "ignore", stderr: "pipe" },
  );
  if ((await child.exited) !== 0)
    throw new Error("tmux could not start the project session. Inspect tmux and reconnect before retrying.");
}

export const launchLocal: Launcher = async (launch) => {
  const agent = Bun.which(launch.engine);
  if (!agent) throw new Error(`Install the ${launch.engine} agent, or attach a running session.`);
  if (launch.log) return launchHeadless({ agent, launch, log: launch.log });
  return launchInTmux({ agent, launch });
};
