import type { projectIndex, Snapshot } from "@shadowclone/projects/browser";
import type { z } from "zod";
import { escapeHtml, promptLine } from "./html";
import { memberLabel } from "../memberLabel";
import { liveSessionsFor } from "./liveMatch";
import { projectLink } from "./route";

type Index = z.infer<typeof projectIndex>;

function engineName(engine: string): string {
  if (engine === "claude") return "Claude Code";
  if (engine === "codex") return "Codex";
  return "IDE agent";
}

export function liveNowMarkup(options: {
  readonly projectId: string;
  readonly folders: readonly string[];
  readonly snapshot: Snapshot;
  readonly index: Index;
}): string {
  const seats = options.snapshot.seats.filter(
    (seat) => seat.liveId !== null || (seat.engine === "mcp" && seat.state === "connected"),
  );
  const seated = new Set(seats.map((seat) => seat.liveId));
  const sessions = liveSessionsFor({ folders: options.folders, sessions: options.index.sessions }).filter(
    (session) => !seated.has(session.id),
  );
  const link = projectLink({ id: options.projectId, view: "sessions" });
  if (!options.index.enabled && !seats.length)
    return `<p class="muted">Live sessions are off. Turn them on, then restart your agent sessions.</p>${promptLine("shadowclone live enable")}`;
  const members = seats.length
    ? `<ul class="rows">${seats
        .map(
          (seat) =>
            `<li><a href="${link}"><span class="live-dot"></span><strong>${engineName(seat.engine)}</strong></a><span class="muted">${memberLabel(seat.role)}. ${escapeHtml(seat.state)}.</span></li>`,
        )
        .join("")}</ul>`
    : `<p class="muted">No agent works on this project now. Ask an agent to lead it. The lead starts its workers.</p>`;
  const others = sessions.length
    ? `<h3>Other sessions in the project folders</h3><p class="muted small">These sessions are not in the project. They get no project context.</p><ul class="rows">${sessions
        .map(
          (session) =>
            `<li><span><span class="live-dot"></span><strong>${engineName(session.engine)}</strong></span><span class="muted">${escapeHtml(session.folder)}${session.branch ? ` on ${escapeHtml(session.branch)}` : ""}. ${escapeHtml(session.state)}.</span></li>`,
        )
        .join("")}</ul>`
    : "";
  return `<h3>In this project</h3>${members}${others}`;
}
