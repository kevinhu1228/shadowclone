import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { catalogMigrations } from "./catalogMigrations";
import { withCatalog } from "./database";
import { projectsForFolder } from "./context/sources";

test("a version 4 catalog keeps each project root as its main folder and drops remote links", () => {
  const directory = realpathSync(mkdtempSync(path.join(os.tmpdir(), "projects-catalog-")));
  const root = path.join(directory, "shop");
  mkdirSync(root);
  try {
    const old = new Database(path.join(directory, "catalog.sqlite"));
    for (const migration of catalogMigrations.slice(0, 4)) old.exec(migration);
    old.query("INSERT INTO projects(id,name,goal,root,allowStart) VALUES('p1','Shop','Test the cart',?,0)").run(root);
    old.exec("INSERT INTO remotes(remote,projectId) VALUES('github.com/example/shop','p1')");
    old.close();
    chmodSync(path.join(directory, "catalog.sqlite"), 0o600);
    const upgraded = withCatalog({
      directory,
      run: (db) => ({
        version: db.query<{ user_version: number }, []>("PRAGMA user_version").get()?.user_version,
        tables: db.query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((row) => row.name),
        matches: projectsForFolder({ db, folder: path.join(root, "src") }),
      }),
    });
    expect(upgraded).toEqual({
      version: 6,
      tables: ["projects", "seats", "sightings", "sources", "threadLinks"],
      matches: [{ id: "p1", name: "Shop", goal: "Test the cart" }],
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a folder that only shares a name prefix with a project folder does not match it", () => {
  const directory = realpathSync(mkdtempSync(path.join(os.tmpdir(), "projects-prefix-")));
  try {
    const matches = withCatalog({
      directory,
      run: (db) => {
        db.query("INSERT INTO projects(id,name,goal,root,allowStart) VALUES('p1','Shop','Test the cart','/code/shop',0)").run();
        db.query("INSERT INTO sources(projectId,folder,main,added) VALUES('p1','/code/shop',1,'2026-12-03')").run();
        return [projectsForFolder({ db, folder: "/code/shop-admin" }), projectsForFolder({ db, folder: "/code/shop/api" })];
      },
    });
    expect(matches.map((found) => found.length)).toEqual([0, 1]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
