import { liveId } from "@shadowclone/live";
import type { Engine } from "./browser";
import { withWorkspace, type Store } from "./database";
import { findProject } from "./context/here";
import { contextPointer } from "./context/pointer";
import { contextDirectory } from "./context/store";
import { projectsAreOff, projectsOffText } from "./context/switch";
import { sessionFolder } from "./context/sources";
import { recordThread, threadFromEnvironment, type ThreadEnvironment } from "./context/threads";
import { takeLeadSeat } from "./leadSeat";
import { requireLive, type ProjectContext } from "./service";

export const noThreadText =
  "This agent gives shadowclone no thread id, so it cannot hold a seat. Ask the owner to attach it on the project page.";

const engineNames: Readonly<Record<Engine, string>> = { claude: "Claude Code", codex: "Codex", mcp: "an IDE agent" };

type LeadRequest = ProjectContext & {
  readonly query: string;
  readonly cwd: string;
  readonly environment: ThreadEnvironment;
};

export async function leadProject(options: LeadRequest): Promise<string> {
  if (projectsAreOff(options)) throw new Error(projectsOffText);
  const thread = threadFromEnvironment(options.environment);
  if (!thread) throw new Error(noThreadText);
  await requireLive(options);
  const project = findProject(options);
  const sessions = (await options.live.list()).filter((session) => session.state !== "ended");
  const record = sessions.find((session) => session.id === liveId({ engine: thread.engine, sessionId: thread.threadId }));
  if (!record)
    throw new Error("Live sessions have not seen this thread. Restart it after shadowclone live enable, then run this again.");
  const seat = takeLeadSeat({
    ...options,
    projectId: project.id,
    cwd: sessionFolder(options.cwd),
    liveId: record.id,
    started: record.startedAt,
    engine: thread.engine,
    liveSessions: new Set(sessions.map((session) => session.id)),
  });
  if (seat.kind === "held")
    throw new Error(`A live session holds the lead seat of "${project.name}". Ask the owner to detach it on the project page first.`);
  if (seat.kind === "member" && !seat.sameProject)
    throw new Error("This session holds a seat in another project. Ask the owner to detach it first.");
  noteThread({ ...options, projectId: project.id });
  const pointer = contextPointer({ name: project.name, directory: contextDirectory({ ...options, projectId: project.id }) });
  const text =
    seat.kind === "member"
      ? `This session already holds the ${seat.role} seat.`
      : `This session is the lead of the project. Call shadowclone_project with operation join, projectId ${project.id} and invitation ${seat.invitation}. Keep credentials private. The owner talks to you. To add a worker, run shadowclone project spawn claude|codex "<task>". Read the updates that workers send to project chat.`;
  return [pointer, text].join("\n\n");
}

export async function seatCreator(
  options: ProjectContext & {
    readonly project: { readonly id: string; readonly name: string };
    readonly lead: Engine;
    readonly cwd: string;
    readonly environment: ThreadEnvironment;
  },
): Promise<string | null> {
  const thread = threadFromEnvironment(options.environment);
  if (!thread) return null;
  const command = `shadowclone project lead "${options.project.name}"`;
  if (thread.engine !== options.lead)
    return `The lead seat is for ${engineNames[options.lead]}, so this ${engineNames[thread.engine]} session is not the lead. Ask that agent to run: ${command}`;
  return leadProject({ ...options, query: options.project.id }).catch(
    (error: unknown) =>
      `This session is not the lead yet. ${error instanceof Error ? error.message : ""} Then run: ${command}`,
  );
}

export function noteThread(
  options: Store & { readonly projectId: string; readonly cwd: string; readonly environment: ThreadEnvironment },
): void {
  const thread = threadFromEnvironment(options.environment);
  if (!thread) return;
  const folder = sessionFolder(options.cwd);
  withWorkspace({ ...options, id: options.projectId, run: (work) => recordThread({ db: work.db, projectId: work.projectId, thread, folder }) });
}

export function resumeProject(options: Store & { readonly query: string }): string {
  if (projectsAreOff(options)) return projectsOffText;
  const project = findProject(options);
  return contextPointer({ name: project.name, directory: contextDirectory({ ...options, projectId: project.id }) });
}
