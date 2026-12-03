import { existsSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import type { Database } from "bun:sqlite";

export type FolderMatch = { readonly id: string; readonly name: string; readonly goal: string };

export function realFolder(folder: string): string {
  const real = realpathSync(folder);
  if (!statSync(real).isDirectory()) throw new Error(`${folder} is not a folder.`);
  return real;
}

export function sessionFolder(cwd: string): string {
  return existsSync(cwd) ? realFolder(cwd) : path.resolve(cwd);
}

export function isInside(options: { readonly source: string; readonly folder: string }): boolean {
  const relative = path.relative(options.source, options.folder);
  return relative === "" || (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== "..");
}

export function projectFolders(options: { readonly db: Database; readonly projectId: string }): string[] {
  return options.db
    .query<{ folder: string }, [string]>("SELECT folder FROM sources WHERE projectId=? ORDER BY main DESC, added, folder")
    .all(options.projectId)
    .map((row) => row.folder);
}

export function addFolder(options: {
  readonly db: Database;
  readonly projectId: string;
  readonly folder: string;
  readonly main: boolean;
}): void {
  options.db
    .query("INSERT OR IGNORE INTO sources(projectId,folder,main,added) VALUES(?,?,?,?)")
    .run(options.projectId, options.folder, Number(options.main), new Date().toISOString());
}

export function removeFolder(options: { readonly db: Database; readonly projectId: string; readonly folder: string }): void {
  options.db.query("DELETE FROM sources WHERE projectId=? AND folder=?").run(options.projectId, options.folder);
  options.db.query("UPDATE sightings SET dismissed=1 WHERE folder=?").run(options.folder);
}

export function projectsForFolder(options: { readonly db: Database; readonly folder: string }): FolderMatch[] {
  const rows = options.db
    .query<FolderMatch & { source: string }, []>(
      "SELECT projects.id, projects.name, projects.goal, sources.folder AS source FROM sources JOIN projects ON projects.id=sources.projectId WHERE projects.archived=0 ORDER BY projects.rowid DESC",
    )
    .all();
  const matches = new Map<string, FolderMatch>();
  for (const { source, ...project } of rows)
    if (isInside({ source, folder: options.folder })) matches.set(project.id, project);
  return [...matches.values()];
}
