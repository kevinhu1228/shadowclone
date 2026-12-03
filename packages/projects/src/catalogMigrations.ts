export const catalogMigrations: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, name TEXT NOT NULL, goal TEXT NOT NULL, root TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0, allowStart INTEGER NOT NULL,revision INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS seats(projectId TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, role TEXT NOT NULL, engine TEXT NOT NULL, liveId TEXT UNIQUE, started TEXT, generation INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'empty', invitation TEXT, expires INTEGER, member TEXT, nonce TEXT UNIQUE, terminal TEXT, reservedAt INTEGER, notified INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(projectId,role));
  PRAGMA user_version=1;`,
  `CREATE TABLE IF NOT EXISTS remotes(remote TEXT PRIMARY KEY, projectId TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE);
  PRAGMA user_version=2;`,
  `CREATE TABLE IF NOT EXISTS sightings(remote TEXT PRIMARY KEY, seen TEXT NOT NULL, dismissed INTEGER NOT NULL DEFAULT 0);
  PRAGMA user_version=3;`,
  `ALTER TABLE seats ADD COLUMN folder TEXT;
  PRAGMA user_version=4;`,
  `DROP TABLE IF EXISTS remotes;
  DROP TABLE IF EXISTS sightings;
  CREATE TABLE sources(projectId TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, folder TEXT NOT NULL, main INTEGER NOT NULL DEFAULT 0, added TEXT NOT NULL, PRIMARY KEY(projectId,folder));
  CREATE TABLE sightings(folder TEXT PRIMARY KEY, seen TEXT NOT NULL, dismissed INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE threadLinks(projectId TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, engine TEXT NOT NULL, threadId TEXT NOT NULL, folder TEXT NOT NULL, first TEXT NOT NULL, last TEXT NOT NULL, PRIMARY KEY(projectId,engine,threadId));
  INSERT INTO sources(projectId,folder,main,added) SELECT id,root,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM projects;
  PRAGMA user_version=5;`,
  `ALTER TABLE projects ADD COLUMN maxWorkers INTEGER NOT NULL DEFAULT 4;
  PRAGMA user_version=6;`,
];
