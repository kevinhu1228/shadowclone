import { expect, test } from "bun:test";
import type { Snapshot } from "@shadowclone/projects/browser";
import { liveNowMarkup } from "./liveNowView";

const session = (options: { readonly id: string; readonly path: string }) => ({
  id: options.id,
  engine: "codex" as const,
  folder: "kitebird-api",
  path: options.path,
  state: "idle",
  repository: "example/kitebird-api",
  branch: "main",
  startedAt: "2026-12-02T10:00:00Z",
  updatedAt: "2026-12-02T10:05:00Z",
  host: null,
});

const seat = (options: { readonly role: string; readonly liveId: string | null }) => ({
  role: options.role,
  engine: "codex" as const,
  liveId: options.liveId,
  generation: 1,
  state: options.liveId ? "connected" : "empty",
  terminal: null,
});

function snapshot(seats: Snapshot["seats"]): Snapshot {
  return {
    project: { id: crypto.randomUUID(), name: "Kitebird", goal: "Ship it", root: "/code/kitebird-api", archived: 0, allowStart: 0, revision: 1, maxWorkers: 4 },
    seats,
    threads: [],
    events: [],
    decisions: [],
    documents: [],
    acceptedPlan: null,
  };
}

const index = {
  suggestions: [],
  projects: [],
  pairs: [],
  root: "/code/kitebird-api",
  enabled: true,
  sessions: [
    session({ id: "live-0000000a", path: "/code/kitebird-api" }),
    session({ id: "live-0000000b", path: "/code/kitebird-api/server" }),
  ],
};

test("live now lists the project's seats apart from the other sessions in its folders", () => {
  const markup = liveNowMarkup({
    projectId: crypto.randomUUID(),
    folders: ["/code/kitebird-api"],
    snapshot: snapshot([seat({ role: "lead", liveId: "live-0000000a" }), seat({ role: "worker", liveId: null })]),
    index,
  });
  const [members = "", others = ""] = markup.split("<h3>Other sessions in the project folders</h3>");
  expect(members).toStartWith("<h3>In this project</h3>");
  expect(members.match(/<li>/g)).toHaveLength(1);
  expect(members).toContain("Lead.");
  expect(others).toContain("These sessions are not in the project.");
  expect(others.match(/<li>/g)).toHaveLength(1);
});

test("live now says that no agent works on the project when no seat has a session", () => {
  const markup = liveNowMarkup({ projectId: crypto.randomUUID(), folders: ["/code/ledgerline"], snapshot: snapshot([]), index });
  expect(markup).toBe('<h3>In this project</h3><p class="muted">No agent works on this project now. Ask an agent to lead it. The lead starts its workers.</p>');
});
