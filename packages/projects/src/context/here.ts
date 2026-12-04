import { listProjects } from "../catalog";
import type { Store } from "../database";
import { folderProjects, openContext, type ProjectContextView } from "./index";
import { contextPointer } from "./pointer";
import type { FolderMatch } from "./sources";
import { projectsAreOff, projectsOffText } from "./switch";

export type ProjectsHere =
  | { readonly kind: "off" }
  | { readonly kind: "none" }
  | { readonly kind: "one"; readonly view: ProjectContextView }
  | { readonly kind: "several"; readonly matches: readonly FolderMatch[] };

export const noProjectText = "No shadowclone project includes this folder.";

export function projectsHere(options: Store & { readonly cwd: string }): ProjectsHere {
  if (projectsAreOff(options)) return { kind: "off" };
  const matches = folderProjects(options);
  const [only] = matches;
  if (!only) return { kind: "none" };
  if (matches.length > 1) return { kind: "several", matches };
  return { kind: "one", view: openContext({ ...options, projectId: only.id }) };
}

export function severalText(matches: readonly FolderMatch[]): string {
  return [
    "Several shadowclone projects include this folder:",
    ...matches.map((match) => `- ${match.name}: ${match.goal}`),
    'Ask the owner which project this task belongs to. Then run shadowclone resume "<project>".',
  ].join("\n");
}

export function hereText(here: ProjectsHere): string {
  switch (here.kind) {
    case "off":
      return projectsOffText;
    case "none":
      return noProjectText;
    case "one":
      return contextPointer({ name: here.view.name, directory: here.view.directory });
    case "several":
      return severalText(here.matches);
  }
}

export function findProject(options: Store & { readonly query: string }): FolderMatch {
  const projects = listProjects(options).filter((project) => !project.archived);
  const query = options.query.trim().toLowerCase();
  const found =
    projects.find((project) => project.id === options.query) ??
    projects.find((project) => project.name.toLowerCase() === query);
  if (found) return { id: found.id, name: found.name, goal: found.goal };
  const names = projects.map((project) => `"${project.name}"`).join(", ");
  throw new Error(names ? `No project is named "${options.query}". Projects: ${names}.` : "There are no projects yet.");
}

export function resolveProject(options: Store & { readonly cwd: string; readonly project?: string }): ProjectContextView {
  if (projectsAreOff(options)) throw new Error(projectsOffText);
  if (options.project) return openContext({ ...options, projectId: findProject({ ...options, query: options.project }).id });
  const here = projectsHere(options);
  if (here.kind === "one") return here.view;
  if (here.kind === "several") throw new Error(`${severalText(here.matches)}\nOr name the project: shadowclone project board "<project>".`);
  throw new Error(`${noProjectText} Name the project: shadowclone project board "<project>".`);
}
