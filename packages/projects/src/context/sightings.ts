import { existsSync } from "node:fs";
import path from "node:path";
import { type Store, withCatalog } from "../database";
import { isInside, realFolder } from "./sources";

export function recordSighting(options: Store & { readonly cwd: string }): void {
  if (!existsSync(path.join(options.directory, "catalog.sqlite")) || !existsSync(options.cwd)) return;
  const folder = realFolder(options.cwd);
  withCatalog({
    ...options,
    run: (db) => {
      const sources = db.query<{ folder: string }, []>("SELECT folder FROM sources").all();
      if (sources.some((source) => isInside({ source: source.folder, folder }))) return;
      db.query("INSERT INTO sightings(folder,seen) VALUES(?,?) ON CONFLICT(folder) DO UPDATE SET seen=excluded.seen").run(
        folder,
        new Date().toISOString(),
      );
    },
  });
}

export function openSightings(options: Store): string[] {
  if (!existsSync(path.join(options.directory, "catalog.sqlite"))) return [];
  return withCatalog({
    ...options,
    run: (db) => {
      const sources = db.query<{ folder: string }, []>("SELECT folder FROM sources").all();
      return db
        .query<{ folder: string }, []>("SELECT folder FROM sightings WHERE dismissed=0 ORDER BY seen DESC LIMIT 40")
        .all()
        .map((row) => row.folder)
        .filter((folder) => !sources.some((source) => isInside({ source: source.folder, folder })))
        .slice(0, 20);
    },
  });
}

export function dismissSighting(options: Store & { readonly folder: string }): void {
  withCatalog({ ...options, run: (db) => db.query("UPDATE sightings SET dismissed=1 WHERE folder=?").run(options.folder) });
}
