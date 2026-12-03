import { listProjects } from "./catalog";
import { summarizeContext } from "./context";
import type { Store } from "./database";

export type ProjectListing = {
  readonly id: string;
  readonly name: string;
  readonly goal: string;
  readonly folders: readonly string[];
  readonly lastActivity: string | null;
};

export function listProjectFolders(store: Store): ProjectListing[] {
  return listProjects(store)
    .filter((project) => !project.archived)
    .map((project) => {
      const summary = summarizeContext({ ...store, projectId: project.id });
      const times = [summary.threads[0]?.last, summary.handoffs[0]?.modified].filter((time): time is string => Boolean(time));
      return {
        id: project.id,
        name: project.name,
        goal: project.goal,
        folders: summary.folders,
        lastActivity: times.sort().at(-1) ?? null,
      };
    });
}

export function listingText(listings: readonly ProjectListing[]): string {
  if (!listings.length) return "There are no projects yet.";
  return listings
    .map((listing) =>
      [
        `${listing.name}: ${listing.goal}`,
        ...listing.folders.map((folder) => `  folder: ${folder}`),
        `  last activity: ${listing.lastActivity ?? "none yet"}`,
      ].join("\n"),
    )
    .join("\n\n");
}
