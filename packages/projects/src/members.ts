import { randomUUID } from "node:crypto";
import type { Engine } from "./browser";
import { projectText } from "./content";
import type { Workspace } from "./database";

function workerNumber(role: string): number {
  if (role === "worker") return 1;
  const match = /^worker-(\d+)$/.exec(role);
  return match ? Number(match[1]) : 0;
}

export function nextWorker(work: Workspace): string {
  const roles = work.db
    .query<{ role: string }, [string]>("SELECT role FROM seats WHERE projectId=?")
    .all(work.projectId)
    .map((seat) => workerNumber(seat.role));
  return `worker-${Math.max(1, ...roles) + 1}`;
}

export function notifyLead(options: { readonly work: Workspace; readonly author: string; readonly text: string }): void {
  options.work.db
    .query(
      "INSERT INTO work.events(id,threadId,author,kind,text,target,created) VALUES(?,?,?,'update',?,'lead',?)",
    )
    .run(randomUUID(), options.work.projectId, projectText(options.author), projectText(options.text), new Date().toISOString());
}

export function leaveProject(options: { readonly work: Workspace; readonly role: string }): void {
  const released = options.work.db
    .query<{ step: string }, [string]>("DELETE FROM work.claims WHERE session=? RETURNING step")
    .all(options.role)
    .map((claim) => `"${claim.step}"`);
  const text = released.length
    ? `${options.role} ended its session and gave back ${released.join(", ")}.`
    : `${options.role} ended its session.`;
  notifyLead({ work: options.work, author: options.role, text });
}

export function addWorker(options: { readonly work: Workspace; readonly engine: Engine }): { readonly role: string } {
  const role = nextWorker(options.work);
  options.work.db
    .query("INSERT INTO seats(projectId,role,engine) VALUES(?,?,?)")
    .run(options.work.projectId, role, options.engine);
  return { role };
}

export function removeWorker(options: { readonly work: Workspace; readonly role: string }): void {
  if (options.role === "lead" || options.role === "worker")
    throw new Error("Detach the lead or the first worker. Only added workers can be removed.");
  const removed = options.work.db
    .query("DELETE FROM seats WHERE projectId=? AND role=?")
    .run(options.work.projectId, options.role);
  if (!removed.changes) throw new Error("No such worker in this project.");
}
