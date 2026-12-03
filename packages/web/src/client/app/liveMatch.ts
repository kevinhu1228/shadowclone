import type { projectIndex } from "@shadowclone/projects/browser";
import type { z } from "zod";

type LiveSession = z.infer<typeof projectIndex>["sessions"][number];

function isInside(options: { readonly folder: string; readonly path: string }): boolean {
  const children = [`${options.folder}/`, `${options.folder}\\`];
  return options.path === options.folder || children.some((prefix) => options.path.startsWith(prefix));
}

export function liveSessionsFor(options: {
  readonly folders: readonly string[];
  readonly sessions: readonly LiveSession[];
}): readonly LiveSession[] {
  return options.sessions.filter((session) => {
    const sessionPath = session.path;
    return sessionPath !== null && options.folders.some((folder) => isInside({ folder, path: sessionPath }));
  });
}
