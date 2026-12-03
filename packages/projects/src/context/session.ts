import type { Store } from "../database";
import { hereText, projectsHere } from "./here";
import { recordHandoff } from "./index";
import { recordSighting } from "./sightings";
import { projectsAreOff } from "./switch";

export function projectSessionNotice(
  options: Store & {
    readonly event: string;
    readonly cwd: string;
    readonly session: string;
  },
): string | null {
  if (projectsAreOff(options)) return null;
  if (options.event === "SessionStart") {
    const here = projectsHere(options);
    if (here.kind === "none") recordSighting(options);
    return here.kind === "one" || here.kind === "several" ? hereText(here) : null;
  }
  if (options.event === "Stop" || options.event === "SessionEnd") recordHandoff(options);
  return null;
}
