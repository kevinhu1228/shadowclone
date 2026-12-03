import type { createLocalProject } from "@shadowclone/projects";
import { type Engine, projectEngine } from "@shadowclone/projects/browser";

const valueFlags = ["--root", "--lead", "--worker"];

const engineNames: Record<Engine, string> = { claude: "Claude Code", codex: "Codex", mcp: "an IDE agent" };

export function createFlags(options: { readonly args: readonly string[]; readonly creatorEngine: Engine | null }) {
  const values = new Map<string, string[]>();
  let allowStart = false;
  for (let index = 0; index < options.args.length; index++) {
    const flag = options.args[index];
    if (flag === "--allow-start" || flag === "--json") {
      allowStart ||= flag === "--allow-start";
      continue;
    }
    const next = options.args[++index];
    if (!flag || !valueFlags.includes(flag) || !next || next.startsWith("--")) return null;
    if (flag !== "--worker" && values.has(flag)) return null;
    values.set(flag, [...(values.get(flag) ?? []), next]);
  }
  const lead = projectEngine.parse(values.get("--lead")?.[0] ?? options.creatorEngine ?? "claude");
  const [worker = lead === "claude" ? "codex" : "claude", ...moreWorkers] = (values.get("--worker") ?? []).map((value) =>
    projectEngine.parse(value),
  );
  return { root: values.get("--root")?.[0] ?? process.cwd(), lead, worker, moreWorkers, allowStart };
}

export function createdSummary(created: ReturnType<typeof createLocalProject>): string {
  const engineOf = (role: string): string => {
    const engine = projectEngine.safeParse(created.seats.find((entry) => entry.role === role)?.engine);
    return engine.success ? engineNames[engine.data] : "none";
  };
  const workers = created.seats.filter((seat) => seat.role !== "lead").map((seat) => `${seat.role} (${engineOf(seat.role)})`);
  return [
    `Created the project "${created.project.name}" (${created.project.id}).`,
    `Lead: ${engineOf("lead")}. Workers: ${workers.join(", ")}.`,
    `Open it with: shadowclone project open "${created.project.name}"`,
  ].join("\n");
}
