import { digest } from "./digest";
import type { Engine, Role } from "./browser";
import { newKey } from "./memberKey";
import { type Workspace, withWorkspace, type Store } from "./database";
import { readProject } from "./catalog";

export type Launch = {
  readonly engine: Exclude<Engine, "mcp">;
  readonly root: string;
  readonly terminal: string;
  readonly nonce: string;
  readonly role: Role;
  readonly prompt: string;
  readonly log: string | null;
};
export type Launcher = (launch: Launch) => Promise<void>;
function reserve(options: { work: Workspace; role: Role }): Launch | null {
  const { work, role } = options;
  const project = readProject(work);
  if (project.archived || !project.allowStart)
    throw new Error("The owner must allow local launch for this project.");
  const seat = work.db
    .query<{ engine: Engine; state: string; generation: number }, [string, Role]>(
      "SELECT engine,state,generation FROM seats WHERE projectId=? AND role=?",
    )
    .get(work.projectId, role);
  if (!seat) throw new Error("Unknown role.");
  if (seat.engine === "mcp")
    throw new Error("Start this agent in its IDE and issue a join code for its seat.");
  if (seat.state !== "empty") return null;
  const nonce = newKey();
  const terminal = "shadowclone-" + digest(nonce).slice(0, 16);
  work.db
    .query(
      "UPDATE seats SET state='starting',nonce=?,terminal=?,reservedAt=?,generation=generation+1 WHERE projectId=? AND role=?",
    )
    .run(digest(nonce), terminal, Date.now(), work.projectId, role);
  return {
    engine: seat.engine,
    role,
    root: project.root,
    terminal,
    nonce,
    prompt: "The owner started this project session. Follow the shadowclone project hook invitation and read the project inbox.",
    log: null,
  };
}
export async function startSession(
  options: Store & {
    id: string;
    role: Role;
    launch: Launcher;
    requestId?: string;
    authorize: (work: Workspace) => void;
  },
) {
  const launch = withWorkspace({
    ...options,
    run: (work) =>
      work.db
        .transaction(() => {
          options.authorize(work);
          if (options.requestId) {
            const receipt = work.db
              .query<{ role: string }, [string]>("SELECT role FROM work.launches WHERE request=?")
              .get(options.requestId);
            if (receipt) {
              if (receipt.role !== options.role)
                throw new Error("This launch request belongs to another role.");
              return null;
            }
            work.db
              .query("INSERT INTO work.launches VALUES(?,?)")
              .run(options.requestId, options.role);
          }
          return reserve({ work, role: options.role });
        })
        .immediate(),
  });
  if (!launch) return { status: "already reserved or attached" };
  try {
    await options.launch(launch);
  } catch (error) {
    withWorkspace({
      ...options,
      run: (work) =>
        work.db
          .query("UPDATE seats SET state='launch failed' WHERE projectId=? AND role=? AND nonce=?")
          .run(work.projectId, options.role, digest(launch.nonce)),
    });
    throw error;
  }
  return { status: "Started, waiting for session", terminal: launch.terminal };
}
