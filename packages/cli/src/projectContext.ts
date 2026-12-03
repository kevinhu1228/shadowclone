import {
  changeFolder,
  findProject,
  hereText,
  noteThread,
  openContext,
  projectStore,
  projectsHere,
  recordSighting,
  resumeProject,
} from "@shadowclone/projects";

export const contextUsage =
  "Project context: resume [project] | project here | project link <project> [folder] | project unlink <project> [folder] | project context <project>";

export function resumeCommand(args: readonly string[]): void {
  const [query, ...extra] = args;
  if (extra.length) throw new Error(contextUsage);
  const store = projectStore();
  const cwd = process.cwd();
  if (query) {
    console.log(resumeProject({ ...store, query, cwd, environment: process.env }));
    return;
  }
  const here = projectsHere({ ...store, cwd });
  if (here.kind === "none")
    throw new Error('No project includes this folder. Run shadowclone resume "<project>", or shadowclone project list.');
  if (here.kind === "one") noteThread({ ...store, projectId: here.view.projectId, cwd, environment: process.env });
  console.log(hereText(here));
}

export function projectContextCommand(args: readonly string[]): boolean {
  const [operation, query, value, ...extra] = args;
  const store = projectStore();
  if (operation === "here") {
    if (query) throw new Error(contextUsage);
    const here = projectsHere({ ...store, cwd: process.cwd() });
    if (here.kind === "none") recordSighting({ ...store, cwd: process.cwd() });
    console.log(hereText(here));
    return true;
  }
  if (operation !== "link" && operation !== "unlink" && operation !== "context") return false;
  if (!query || extra.length) throw new Error(contextUsage);
  const project = findProject({ ...store, query });
  const target = { ...store, projectId: project.id };
  if (operation === "context") {
    console.log(JSON.stringify(openContext(target), null, 2));
    return true;
  }
  const folders = changeFolder({ ...target, folder: value ?? process.cwd(), linked: operation === "link" });
  console.log([`${project.name} uses these folders:`, ...folders.map((folder) => `- ${folder}`)].join("\n"));
  return true;
}
