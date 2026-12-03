import { existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { privateDirectory, type Store } from "../database";

export const projectsOffText = "shadowclone projects are off. Run shadowclone project on to use them.";

function marker(store: Store): string {
  return path.join(store.directory, "off");
}

export function projectsAreOff(store: Store): boolean {
  return existsSync(marker(store));
}

export function switchProjects(options: Store & { readonly on: boolean }): void {
  if (options.on) {
    rmSync(marker(options), { force: true });
    return;
  }
  privateDirectory(options.directory);
  writeFileSync(marker(options), "", { mode: 0o600 });
}
