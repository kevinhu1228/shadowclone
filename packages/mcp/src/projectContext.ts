import { z } from "zod";
import {
  contextPointer,
  findProject,
  hereText,
  openContext,
  projectBoard,
  projectsHere,
  readContext,
  type ProjectContext,
} from "@shadowclone/projects";

const project = z.string().min(1).max(200).optional();

export const projectContextInput = z.discriminatedUnion("operation", [
  z.strictObject({ operation: z.literal("here"), project }),
  z.strictObject({ operation: z.literal("read"), file: z.string().min(1).max(240), project }),
  z.strictObject({ operation: z.literal("board"), project }),
]);

const advertisedProjectContextInput = z.strictObject({
  operation: z.enum(["here", "read", "board"]),
  project,
  file: z.string().min(1).max(240).optional(),
});

export const projectContextTool = {
  name: "shadowclone_project_context",
  description:
    "Read a shadowclone project when the owner names it, or when you hold a seat in it. Use here for its context path and file list. If several projects use the folder, ask the owner which one, then pass its name as project. Use read with a relative file, such as project.md or plans/rate-limits.md, when your sandbox blocks the path. Use board to see the plan steps that are open, claimed, or done. Only the lead and its workers take steps, with shadowclone_project_work takeStep.",
  inputSchema: z.toJSONSchema(advertisedProjectContextInput, { io: "input" }),
};

export function runProjectContext(options: { readonly context: ProjectContext; readonly input: unknown; readonly cwd: string }) {
  const input = projectContextInput.parse(options.input);
  const here = projectsHere({ ...options.context, cwd: options.cwd });
  if (here.kind === "off") return { project: null, message: hereText(here) };
  const view = input.project
    ? openContext({ ...options.context, projectId: findProject({ ...options.context, query: input.project }).id })
    : here.kind === "one"
      ? here.view
      : null;
  if (!view)
    return here.kind === "several"
      ? { project: null, projects: here.matches.map((match) => match.name), message: hereText(here) }
      : { project: null, message: `${hereText(here)} Name the project with project.` };
  const target = { ...options.context, projectId: view.projectId };
  if (input.operation === "here")
    return { project: view.name, pointer: contextPointer({ name: view.name, directory: view.directory }), folders: view.folders, files: view.files };
  if (input.operation === "board") return { project: view.name, board: projectBoard(target) };
  return { project: view.name, file: input.file, text: readContext({ ...target, file: input.file }) };
}
