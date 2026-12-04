import { escapeHtml } from "./html";
import { settingsLink } from "./route";

export type OverviewCounts = {
  readonly skills: number;
  readonly projects: number;
  readonly needs: number;
  readonly cloneUpdates: number;
};

type Part = {
  readonly name: string;
  readonly fact: string;
  readonly detail: string;
  readonly href: string;
  readonly link: string;
};

function count(options: { readonly value: number; readonly one: string; readonly many: string }): string {
  return `${options.value} ${options.value === 1 ? options.one : options.many}`;
}

function knowFact(skills: number): string {
  return skills ? `${count({ value: skills, one: "skill", many: "skills" })} in every agent` : "No skills equipped yet";
}

function workFact(counts: OverviewCounts): string {
  if (!counts.projects) return "No projects yet";
  const projects = count({ value: counts.projects, one: "project", many: "projects" });
  return counts.needs ? `${projects}, ${counts.needs} ${counts.needs === 1 ? "needs" : "need"} you` : projects;
}

function runFact(cloneUpdates: number): string {
  if (!cloneUpdates) return "No clone needs you";
  return `${count({ value: cloneUpdates, one: "clone update needs", many: "clone updates need" })} you`;
}

export function overviewParts(counts: OverviewCounts): readonly Part[] {
  return [
    {
      name: "What they know",
      fact: knowFact(counts.skills),
      detail: "One set of skills and instructions in every agent, kept current from your corrections.",
      href: "/",
      link: "Open skills",
    },
    {
      name: "What they work on",
      fact: workFact(counts),
      detail: "Projects with shared plans, decisions, a board, and handoffs, for a lead and its workers.",
      href: "/projects",
      link: "Open projects",
    },
    {
      name: "Where they run",
      fact: runFact(counts.cloneUpdates),
      detail: "Workers on this machine, clones in Docker, the bot on GitHub, and your phone.",
      href: settingsLink("clones"),
      link: "Open clones",
    },
  ];
}

export function overviewMarkup(counts: OverviewCounts): string {
  const parts = overviewParts(counts)
    .map(
      (part, index) =>
        `<li><a class="project-card part-card" href="${escapeHtml(part.href)}"><span class="part-number">${index + 1}</span><strong class="part-name">${escapeHtml(part.name)}</strong><span class="part-fact">${escapeHtml(part.fact)}</span><span class="muted">${escapeHtml(part.detail)}</span><span class="part-link">${escapeHtml(part.link)}</span></a></li>`,
    )
    .join("");
  return `<div class="intro"><h1>Overview</h1><p class="muted">Your agents do the work. shadowclone controls what they know, what they work on, and where they run.</p></div><ol class="project-list part-list">${parts}</ol>`;
}
