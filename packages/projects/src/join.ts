import { liveId } from "@shadowclone/live";
import { withWorkspace, type Store } from "./database";
import { findProject } from "./context/here";
import { contextPointer } from "./context/pointer";
import { contextDirectory } from "./context/store";
import { projectsAreOff, projectsOffText } from "./context/switch";
import { sessionFolder } from "./context/sources";
import { recordThread, threadFromEnvironment, type ThreadEnvironment } from "./context/threads";
import { joinSeat } from "./members";
import { requireLive, type ProjectContext } from "./service";

export const noThreadText =
  "This agent gives shadowclone no thread id. Ask the owner for a join code from the project page.";

export async function joinProject(
  options: ProjectContext & { readonly query: string; readonly cwd: string; readonly environment: ThreadEnvironment },
): Promise<string> {
  if (projectsAreOff(options)) throw new Error(projectsOffText);
  const thread = threadFromEnvironment(options.environment);
  if (!thread) throw new Error(noThreadText);
  await requireLive(options);
  const project = findProject(options);
  const id = liveId({ engine: thread.engine, sessionId: thread.threadId });
  const record = (await options.live.list()).find((session) => session.id === id && session.state !== "ended");
  if (!record)
    throw new Error("Live sessions have not seen this thread. Restart it after shadowclone live enable, then run this again.");
  noteThread({ ...options, projectId: project.id });
  const joined = joinSeat({
    ...options,
    projectId: project.id,
    cwd: sessionFolder(options.cwd),
    liveId: record.id,
    started: record.startedAt,
    engine: thread.engine,
  });
  const pointer = contextPointer({ name: project.name, directory: contextDirectory({ ...options, projectId: project.id }) });
  return [pointer, joined ?? "This session already has a seat in the project."].join("\n\n");
}

export function noteThread(
  options: Store & { readonly projectId: string; readonly cwd: string; readonly environment: ThreadEnvironment },
): void {
  const thread = threadFromEnvironment(options.environment);
  if (!thread) return;
  const folder = sessionFolder(options.cwd);
  withWorkspace({ ...options, id: options.projectId, run: (work) => recordThread({ db: work.db, projectId: work.projectId, thread, folder }) });
}

export function resumeProject(
  options: Store & { readonly query: string; readonly cwd: string; readonly environment: ThreadEnvironment },
): string {
  if (projectsAreOff(options)) return projectsOffText;
  const project = findProject(options);
  noteThread({ ...options, projectId: project.id });
  return contextPointer({ name: project.name, directory: contextDirectory({ ...options, projectId: project.id }) });
}
