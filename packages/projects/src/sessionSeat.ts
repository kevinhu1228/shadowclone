import { existsSync } from "node:fs";
import path from "node:path";
import { liveId } from "@shadowclone/live";
import type { Role } from "./browser";
import { withCatalog, type Store } from "./database";
import { threadFromEnvironment, type ThreadEnvironment } from "./context/threads";

export type SessionSeat = { readonly projectId: string; readonly role: Role; readonly liveId: string };

export function sessionSeat(options: Store & { readonly environment: ThreadEnvironment }): SessionSeat | null {
  const thread = threadFromEnvironment(options.environment);
  if (!thread || !existsSync(path.join(options.directory, "catalog.sqlite"))) return null;
  const id = liveId({ engine: thread.engine, sessionId: thread.threadId });
  const seat = withCatalog({
    ...options,
    run: (db) =>
      db
        .query<{ projectId: string; role: Role }, [string]>(
          "SELECT seats.projectId,seats.role FROM seats JOIN projects ON projects.id=seats.projectId WHERE seats.liveId=? AND projects.archived=0",
        )
        .get(id),
  });
  return seat ? { ...seat, liveId: id } : null;
}
