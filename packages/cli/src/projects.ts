import {
  createLocalProject,
  findProject,
  indexProjects,
  leadProject,
  listingText,
  listProjectFolders,
  localProjects,
  ownerProject,
  projectStore,
  seatCreator,
  switchProjects,
  threadFromEnvironment,
} from "@shadowclone/projects";
import { projectEngine, projectRole, projectSnapshot } from "@shadowclone/projects/browser";
import { z } from "zod";
import { openProjectPage, serveProjectPage } from "./projectPage";
import { projectTerminal } from "./projectTerminal";
import { contextUsage, projectContextCommand } from "./projectContext";
import { boardUsage, projectBoardCommand } from "./projectBoard";
import { createdSummary, createFlags } from "./projectCreate";
import { projectSpawnCommand, spawnUsage } from "./projectSpawn";

export const projectsUsage =
  `${contextUsage}\n${boardUsage}\n${spawnUsage}\nProjects: project open [project] [--no-open] | tui [id] | list [--json] | on | off | create <name> <goal> [--root <directory>] [--lead claude|codex|mcp] [--worker claude|codex|mcp]... [--allow-start] [--json] | invite <id> <lead|worker|worker-<n>> | add-worker <id> <claude|codex|mcp> | status <id> --json | action <id> <json>`;
export async function projectCommand(args: readonly string[]) {
  const [operation = "open", id, value, ...argsLeft] = args;
  if (projectContextCommand(args) || projectBoardCommand(args)) return;
  const context = localProjects();
  switch (operation) {
    case "open": {
      const unknownFlag = args.slice(1).find((arg) => arg.startsWith("--") && arg !== "--no-open");
      if (unknownFlag) throw new Error(`Unknown flag ${unknownFlag}. To start the server without a browser, use --no-open.`);
      const positional = args.slice(1).filter((arg) => arg !== "--no-open");
      if (positional.length > 1) throw new Error(projectsUsage);
      const [requested] = positional;
      const projectId = requested ? findProject({ ...projectStore(), query: requested }).id : undefined;
      return openProjectPage({ projectId, open: !args.includes("--no-open") });
    }
    case "serve-page":
      if (value) throw new Error(projectsUsage);
      return serveProjectPage(id);
    case "tui":
      return projectTerminal(id);
    case "list":
      if (id && id !== "--json") throw new Error(projectsUsage);
      console.log(
        id
          ? JSON.stringify(await indexProjects({ ...context, root: process.cwd() }), null, 2)
          : listingText(listProjectFolders(projectStore())),
      );
      return;
    case "lead":
      if (!id || value) throw new Error(projectsUsage);
      console.log(await leadProject({ ...context, query: id, cwd: process.cwd(), environment: process.env }));
      return;
    case "spawn":
      return projectSpawnCommand({ context, args: args.slice(1) });
    case "on":
    case "off":
      if (id) throw new Error(projectsUsage);
      switchProjects({ ...projectStore(), on: operation === "on" });
      console.log(operation === "on" ? "shadowclone projects are on." : "shadowclone projects are off. Agents will not propose or join projects.");
      return;
    case "create": {
      if (!id || !value) throw new Error(projectsUsage);
      const flags = createFlags({ args: argsLeft, creatorEngine: threadFromEnvironment(process.env)?.engine ?? null });
      if (!flags) throw new Error(projectsUsage);
      const created = createLocalProject({ ...context, input: { name: id, goal: value, ...flags } });
      const lead = await seatCreator({
        ...context,
        project: created.project,
        lead: flags.lead,
        cwd: process.cwd(),
        environment: process.env,
      });
      const view = lead ? projectSnapshot.parse(await ownerProject({ ...context, id: created.project.id, input: { operation: "read" } })) : created;
      console.log(
        argsLeft.includes("--json")
          ? JSON.stringify({ ...view, lead }, null, 2)
          : [createdSummary(created), ...(lead ? [lead] : [])].join("\n\n"),
      );
      return;
    }
    case "invite": {
      if (!id || argsLeft.length) throw new Error(projectsUsage);
      console.log(
        JSON.stringify(
          await ownerProject({
            ...context,
            id,
            input: { operation: "invite", role: projectRole.parse(value) },
          }),
        ),
      );
      return;
    }
    case "add-worker": {
      if (!id || !value || argsLeft.length) throw new Error(projectsUsage);
      const engine = projectEngine.parse(value);
      const { role } = z
        .object({ role: projectRole })
        .parse(await ownerProject({ ...context, id, input: { operation: "addWorker", engine } }));
      if (engine !== "mcp") {
        console.log(`Added ${role}. Attach a running ${engine === "claude" ? "Claude Code" : "Codex"} session to it, or start one, on the Sessions page. Or ask a running session to run shadowclone project join with the project name.`);
        return;
      }
      const invite = z
        .object({ invitation: z.string() })
        .parse(await ownerProject({ ...context, id, input: { operation: "invite", role } }));
      console.log(`Added ${role}. Give this one-time code to the IDE agent within 5 minutes: ${invite.invitation}`);
      return;
    }
    case "status":
    case "show":
    case "action": {
      if (
        !id ||
        (operation === "status" && value && value !== "--json") ||
        argsLeft.length ||
        (operation === "action" && !value)
      )
        throw new Error(projectsUsage);
      const input: unknown =
        operation !== "action" ? { operation: "read" } : JSON.parse(value ?? "");
      console.log(JSON.stringify(await ownerProject({ ...context, id, input }), null, 2));
      return;
    }
    default:
      throw new Error(projectsUsage);
  }
}
