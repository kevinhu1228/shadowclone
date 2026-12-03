import { existsSync } from "node:fs";
import path from "node:path";
import { readProject } from "../catalog";
import { type Store, withCatalog, withWorkspace } from "../database";
import { listContextFiles, readContextFile, writeContextFile } from "./files";
import { contextPointer } from "./pointer";
import { addFolder, projectFolders, projectsForFolder, realFolder, removeFolder, sessionFolder, type FolderMatch } from "./sources";
import { commitContext, contextDirectory, ensureContext } from "./store";
import { noHandoffYet } from "./plainText";
import { settleBoard } from "./board";
import { projectState, summarizeHandoff, summarizePlan } from "./summary";
import { projectThreads } from "./threads";
import type { ContextSummary } from "../contextViews";

export { contextPointer } from "./pointer";

export type ProjectContextView = {
  readonly projectId: string;
  readonly name: string;
  readonly directory: string;
  readonly folders: readonly string[];
  readonly files: readonly string[];
};

export function openContext(options: Store & { readonly projectId: string }): ProjectContextView {
  return withWorkspace({
    ...options,
    id: options.projectId,
    run: (work) => {
      const project = readProject(work);
      const directory = ensureContext({ directory: contextDirectory(options), project });
      return {
        projectId: project.id,
        name: project.name,
        directory,
        folders: projectFolders({ db: work.db, projectId: project.id }),
        files: listContextFiles(directory),
      };
    },
  });
}

export function changeFolder(
  options: Store & { readonly projectId: string; readonly folder: string; readonly linked: boolean },
): readonly string[] {
  const folder = options.linked ? realFolder(options.folder) : path.resolve(options.folder);
  return withWorkspace({
    ...options,
    id: options.projectId,
    run: (work) =>
      work.db
        .transaction(() => {
          if (options.linked) addFolder({ db: work.db, projectId: work.projectId, folder, main: false });
          else removeFolder({ db: work.db, projectId: work.projectId, folder });
          return projectFolders({ db: work.db, projectId: work.projectId });
        })
        .immediate(),
  });
}

export function folderProjects(options: Store & { readonly cwd: string }): FolderMatch[] {
  if (!existsSync(path.join(options.directory, "catalog.sqlite"))) return [];
  const folder = sessionFolder(options.cwd);
  return withCatalog({ ...options, run: (db) => projectsForFolder({ db, folder }) });
}

export function readContext(options: Store & { readonly projectId: string; readonly file: string }): string {
  return readContextFile({ directory: openContext(options).directory, file: options.file });
}

export function recordHandoff(options: Store & { readonly cwd: string; readonly session: string }): readonly string[] {
  return folderProjects(options).flatMap((project) => {
    settleBoard({ ...options, projectId: project.id });
    const commit = commitContext({
      directory: contextDirectory({ ...options, projectId: project.id }),
      message: `Handoff from ${options.session}`,
    });
    return commit ? [commit] : [];
  });
}

export function summarizeContext(options: Store & { readonly projectId: string }): ContextSummary {
  const view = openContext(options);
  const { project, threads } = withWorkspace({
    ...options,
    id: options.projectId,
    run: (work) => ({ project: readProject(work), threads: projectThreads({ db: work.db, projectId: work.projectId }) }),
  });
  const markdown = (folder: string) => view.files.filter((file) => file.startsWith(`${folder}/`) && file.endsWith(".md"));
  const handoffs = markdown("sessions")
    .map((file) => summarizeHandoff({ directory: view.directory, file }))
    .sort((left, right) => right.modified.localeCompare(left.modified));
  const written = view.files.includes("project.md") ? projectState(readContextFile({ directory: view.directory, file: "project.md" })) : null;
  return {
    projectId: view.projectId,
    name: view.name,
    goal: project.goal,
    directory: view.directory,
    pointer: contextPointer({ name: view.name, directory: view.directory }),
    state: written ?? handoffs[0]?.excerpt ?? (view.files.includes("project.md") ? noHandoffYet : null),
    folders: [...view.folders],
    threads,
    plans: markdown("plans").map((file) => summarizePlan({ directory: view.directory, file })),
    handoffs: handoffs.slice(0, 8),
    files: [...view.files],
  };
}

export function saveContextEdit(
  options: Store & { readonly projectId: string; readonly file: string; readonly text: string; readonly base?: string },
) {
  const view = openContext(options);
  if (options.base !== undefined && view.files.includes(options.file)) {
    const current = readContextFile({ directory: view.directory, file: options.file });
    if (current !== options.base) return { file: options.file, conflict: true as const, current };
  }
  writeContextFile({ directory: view.directory, file: options.file, text: options.text });
  return { file: options.file, commit: commitContext({ directory: view.directory, message: `The owner edited ${options.file}` }) };
}
