import { expect, test } from "bun:test";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { indexProjects } from "../service";
import { projectFixture } from "../fixtures";
import { dismissSighting, openSightings } from "./sightings";
import { projectSessionNotice } from "./session";

function outsideFolder(name: string): string {
  return realpathSync(mkdtempSync(path.join(os.tmpdir(), `projects-${name}-`)));
}

test("a session in a folder outside every project becomes one suggestion until the owner adds or dismisses it", async () => {
  const f = projectFixture();
  const atlas = outsideFolder("atlas");
  const ledger = outsideFolder("ledger");
  try {
    const start = (cwd: string) => projectSessionNotice({ ...f.context, event: "SessionStart", cwd, session: "Codex" });
    expect(start(atlas)).toBeNull();
    start(atlas);
    expect(openSightings(f.context)).toEqual([atlas]);
    expect((await indexProjects({ ...f.context, root: f.root })).suggestions).toEqual([atlas]);
    await f.owner({ operation: "link", folder: atlas });
    expect(openSightings(f.context)).toEqual([]);
    await f.owner({ operation: "unlink", folder: atlas });
    expect(openSightings(f.context)).toEqual([]);
    start(ledger);
    dismissSighting({ ...f.context, folder: ledger });
    start(ledger);
    expect(openSightings(f.context)).toEqual([]);
  } finally {
    f.remove();
    for (const folder of [atlas, ledger]) rmSync(folder, { recursive: true, force: true });
  }
});
