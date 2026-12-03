import type { Store } from "../database";
import { projectsHere } from "./here";
import { recordHandoff } from "./index";
import { recordSighting } from "./sightings";
import { projectsAreOff } from "./switch";

export function followProjectSession(
  options: Store & {
    readonly event: string;
    readonly cwd: string;
    readonly session: string;
  },
): void {
  if (projectsAreOff(options)) return;
  if (options.event === "SessionStart" && projectsHere(options).kind === "none") recordSighting(options);
  if (options.event === "Stop" || options.event === "SessionEnd") recordHandoff(options);
}
