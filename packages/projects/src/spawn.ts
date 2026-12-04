import { realpathSync } from "node:fs";
import path from "node:path";
import type { Engine } from "./browser";
import { readProject } from "./catalog";
import { contextPointer } from "./context/pointer";
import { contextDirectory } from "./context/store";
import type { ThreadEnvironment } from "./context/threads";
import { withWorkspace, type Workspace } from "./database";
import { digest } from "./digest";
import type { Launch } from "./launcher";
import { newKey } from "./memberKey";
import { nextWorker, notifyLead } from "./members";
import { requireLive, type ProjectContext } from "./service";
import { sessionSeat } from "./sessionSeat";

const startingMilliseconds = 120_000;

export const notLeadText =
  'Only the lead of a project can start a worker. If the owner asked you to lead, run shadowclone project lead "<project>" first.';

type WorkerEngine = Exclude<Engine, "mcp">;

export type SpawnedWorker = {
  readonly role: string;
  readonly engine: WorkerEngine;
  readonly terminal: string;
  readonly log: string | null;
};

type WorkerRequest = {
  readonly work: Workspace;
  readonly engine: WorkerEngine;
  readonly task: string;
  readonly folder: string;
  readonly background: boolean;
  readonly liveSessions: ReadonlySet<string>;
  readonly directory: string;
};

function liveWorkers(options: Pick<WorkerRequest, "work" | "liveSessions">): number {
  const now = Date.now();
  return options.work.db
    .query<{ liveId: string | null; state: string; reservedAt: number | null }, [string]>(
      "SELECT liveId,state,reservedAt FROM seats WHERE projectId=? AND role!='lead'",
    )
    .all(options.work.projectId)
    .filter(
      (seat) =>
        (seat.liveId !== null && options.liveSessions.has(seat.liveId)) ||
        (seat.state === "starting" && (seat.reservedAt ?? 0) > now - startingMilliseconds),
    ).length;
}

function freeSeat(options: Pick<WorkerRequest, "work" | "engine" | "liveSessions">): string | null {
  const seats = options.work.db
    .query<{ role: string; liveId: string | null }, [string, string]>(
      "SELECT role,liveId FROM seats WHERE projectId=? AND role!='lead' AND engine=? AND state IN ('empty','disconnected','launch failed') ORDER BY length(role), role",
    )
    .all(options.work.projectId, options.engine);
  return seats.find((seat) => seat.liveId === null || !options.liveSessions.has(seat.liveId))?.role ?? null;
}

function workerPrompt(options: { readonly role: string; readonly name: string; readonly task: string; readonly pointer: string }): string {
  return [
    `You are ${options.role} in the shadowclone project "${options.name}". The project lead started you for this task:`,
    options.task,
    options.pointer,
    "Follow the project invitation that the session hook gives you. Send the lead a short update in project chat when you finish the task or when something blocks you. Ask the lead, not the owner, for context.",
  ].join("\n\n");
}

function reserveWorker(options: WorkerRequest): Launch {
  const { work } = options;
  const project = readProject(work);
  if (project.archived) throw new Error("This project is archived.");
  const running = liveWorkers(options);
  if (running >= project.maxWorkers)
    throw new Error(
      `The project has reached its worker limit (${running} live, limit ${project.maxWorkers}). Wait for a worker to end, or ask the owner to raise the limit.`,
    );
  const role = freeSeat(options) ?? nextWorker(work);
  work.db.query("INSERT OR IGNORE INTO seats(projectId,role,engine) VALUES(?,?,?)").run(work.projectId, role, options.engine);
  const nonce = newKey();
  const terminal = `${options.background ? "background" : "shadowclone"}-${digest(nonce).slice(0, 16)}`;
  work.db
    .query(
      "UPDATE seats SET state='starting',liveId=NULL,started=NULL,member=NULL,invitation=NULL,expires=NULL,nonce=?,terminal=?,reservedAt=?,generation=generation+1,notified=0,folder=? WHERE projectId=? AND role=?",
    )
    .run(digest(nonce), terminal, Date.now(), options.folder, work.projectId, role);
  const engineName = options.engine === "claude" ? "Claude Code" : "Codex";
  notifyLead({
    work,
    author: "lead",
    text: `The lead started ${role} (${engineName}) ${options.background ? "in the background" : "in tmux"}: ${options.task}`,
  });
  const pointer = contextPointer({ name: project.name, directory: contextDirectory({ directory: options.directory, projectId: work.projectId }) });
  return {
    engine: options.engine,
    role,
    root: options.folder,
    terminal,
    nonce,
    prompt: workerPrompt({ role, name: project.name, task: options.task, pointer }),
    log: options.background ? path.join(work.folder, "workers", `${terminal}.log`) : null,
  };
}

export async function spawnWorker(
  options: ProjectContext & {
    readonly engine: WorkerEngine;
    readonly task: string;
    readonly folder: string;
    readonly background: boolean;
    readonly environment: ThreadEnvironment;
  },
): Promise<SpawnedWorker> {
  const caller = sessionSeat(options);
  if (caller?.role !== "lead") throw new Error(notLeadText);
  await requireLive(options);
  const liveSessions = new Set(
    (await options.live.list()).filter((session) => session.state !== "ended").map((session) => session.id),
  );
  if (!liveSessions.has(caller.liveId)) throw new Error(notLeadText);
  const folder = realpathSync(options.folder);
  const launch = withWorkspace({
    ...options,
    id: caller.projectId,
    run: (work) => work.db.transaction(() => reserveWorker({ ...options, work, folder, liveSessions })).immediate(),
  });
  try {
    await options.launch(launch);
  } catch (error) {
    withWorkspace({
      ...options,
      id: caller.projectId,
      run: (work) =>
        work.db
          .query("UPDATE seats SET state='launch failed' WHERE projectId=? AND role=? AND nonce=?")
          .run(work.projectId, launch.role, digest(launch.nonce)),
    });
    throw error;
  }
  return { role: launch.role, engine: options.engine, terminal: launch.terminal, log: launch.log };
}
