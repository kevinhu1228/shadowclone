import { expect, test } from "bun:test";
import { liveSessionsFor } from "./liveMatch";

const session = (path: string | null) => ({
  id: path ?? "none",
  engine: "codex" as const,
  folder: "kitebird-api",
  path,
  state: "working",
  repository: "example/kitebird-api",
  branch: null,
  startedAt: "2026-12-02T10:00:00Z",
  updatedAt: "2026-12-02T10:05:00Z",
  host: null,
});

test("a live session in a project folder or below it shows on the project, and others do not", () => {
  const sessions = [
    session("/code/kitebird-api"),
    session("/code/kitebird-api/server"),
    session("/code/kitebird-api-old"),
    session("/code/ledgerline"),
    session(null),
  ];
  const matched = liveSessionsFor({ folders: ["/code/kitebird-api", "/notes/kitebird"], sessions });
  expect(matched.map((entry) => entry.path)).toEqual(["/code/kitebird-api", "/code/kitebird-api/server"]);
});
