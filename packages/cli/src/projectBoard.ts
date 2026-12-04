import { claimStep, projectBoard, projectStore, releaseStep, resolveProject, sessionSeat } from "@shadowclone/projects";

export const boardUsage =
  "Project board: project board [project] | project claim <step> [--plan <plan>] | project release <step> [--plan <plan>] (claim and release only from a session that holds a seat)";

const noSeatText =
  "Only a session that holds a seat in the project can take or give back a step. Ask the project lead to start a worker for this work.";

function flags(options: { readonly args: readonly string[]; readonly allowed: readonly string[] }): {
  readonly positional: string[];
  readonly named: ReadonlyMap<string, string>;
} {
  const positional: string[] = [];
  const named = new Map<string, string>();
  for (let index = 0; index < options.args.length; index += 1) {
    const flag = options.args[index] ?? "";
    if (!flag.startsWith("--")) {
      positional.push(flag);
      continue;
    }
    const value = options.args[index + 1];
    if (!options.allowed.includes(flag) || value === undefined) throw new Error(boardUsage);
    named.set(flag, value);
    index += 1;
  }
  return { positional, named };
}

export function projectBoardCommand(args: readonly string[]): boolean {
  const [operation, ...rest] = args;
  if (operation !== "board" && operation !== "claim" && operation !== "release") return false;
  if (operation === "board") {
    const { positional } = flags({ args: rest, allowed: [] });
    if (positional.length > 1) throw new Error(boardUsage);
    const { projectId } = resolveProject({ ...projectStore(), cwd: process.cwd(), project: positional[0] });
    const items = projectBoard({ ...projectStore(), projectId });
    for (const item of items) {
      const state = item.done ? "done" : item.claim ? `claimed by ${item.claim.session}` : "open";
      console.log(`[${state}] ${item.step} (${item.plan})`);
    }
    if (!items.length) console.log("No plan steps yet.");
    return true;
  }
  const { positional, named } = flags({ args: rest, allowed: ["--plan"] });
  const [step, ...extra] = positional;
  if (!step || extra.length) throw new Error(boardUsage);
  const seat = sessionSeat({ ...projectStore(), environment: process.env });
  if (!seat) throw new Error(noSeatText);
  const target = { ...projectStore(), projectId: seat.projectId, plan: named.get("--plan") ?? "", step };
  if (operation === "release") {
    const released = releaseStep({ ...target, session: seat.role });
    console.log(released.released ? `Released "${released.step}" in ${released.plan}.` : `"${released.step}" was not claimed.`);
    return true;
  }
  const result = claimStep({ ...target, session: seat.role });
  if (!result.claimed) throw new Error(`"${result.step}" is already claimed by ${result.by}. Choose another open step.`);
  console.log(`Claimed "${result.step}" in ${result.plan} as ${result.by}.`);
  return true;
}
