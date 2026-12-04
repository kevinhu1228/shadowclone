import { agents, clones } from "../data/settings.js";
import { projects } from "../data/projects.js";
import { openItems } from "../state.js";
import { shell } from "./parts.js";

const equippedSkills = 14;

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function parts() {
  const items = openItems();
  const projectItems = items.filter((item) => item.project !== null).length;
  const newSkills = items.filter((item) => item.kind === "rule").length;
  const working = clones.machines.filter((entry) => entry.status === "Set up").length;
  const bots = clones.github.filter((entry) => entry.status === "Ready").length;
  return [
    {
      name: "What they know",
      fact: `${plural(equippedSkills, "skill", "skills")} in ${plural(agents.length, "agent", "agents")}`,
      extra: newSkills ? `${plural(newSkills, "new skill", "new skills")} to review` : "No new skill to review",
      detail: "One set of skills and instructions in every agent, kept current from your corrections.",
      href: "/skills/",
      link: "Open skills",
    },
    {
      name: "What they work on",
      fact: plural(projects.length, "project", "projects"),
      extra: projectItems ? `${projectItems} ${projectItems === 1 ? "needs" : "need"} you` : "Nothing needs you",
      detail: "Projects with shared plans, decisions, a board, and handoffs, for a lead and its workers.",
      href: "#/projects",
      link: "Open projects",
    },
    {
      name: "Where they run",
      fact: `Clones in ${plural(working, "repo", "repos")}`,
      extra: `The bot in ${plural(bots, "repo", "repos")}`,
      detail: "Workers on this machine, clones in Docker, the bot on GitHub, and your phone.",
      href: "#/settings/clones",
      link: "Open clones",
    },
  ];
}

export function renderOverview() {
  const cards = parts()
    .map(
      (part, index) => `
      <li>
        <a class="project-card part-card" href="${part.href}">
          <span class="part-number">${index + 1}</span>
          <strong class="part-name">${part.name}</strong>
          <span class="part-fact">${part.fact}</span>
          <span class="part-fact">${part.extra}</span>
          <span class="muted">${part.detail}</span>
          <span class="part-link">${part.link}</span>
        </a>
      </li>`,
    )
    .join("");
  return shell({
    section: "overview",
    body: `
      <section class="intro">
        <h1>Overview</h1>
        <p class="muted">Your agents do the work. shadowclone controls what they know, what they work on, and where they run.</p>
      </section>
      <ol class="project-list part-list">${cards}</ol>`,
  });
}
