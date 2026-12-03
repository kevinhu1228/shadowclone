import type { Database } from "bun:sqlite";
import type { ThreadLink } from "../contextViews";

const threadEngines = ["claude", "codex"] as const;
const threadIdPattern = /^[A-Za-z0-9-]{8,128}$/;

export type ThreadEngine = (typeof threadEngines)[number];
export type AgentThread = { readonly engine: ThreadEngine; readonly threadId: string };
export type ThreadEnvironment = Readonly<Record<string, string | undefined>>;


const variableByEngine: Readonly<Record<ThreadEngine, string>> = {
  claude: "CLAUDE_CODE_SESSION_ID",
  codex: "CODEX_THREAD_ID",
};

export function threadFromEnvironment(environment: ThreadEnvironment): AgentThread | null {
  for (const engine of threadEngines) {
    const threadId = environment[variableByEngine[engine]];
    if (threadId && threadIdPattern.test(threadId)) return { engine, threadId };
  }
  return null;
}

export function resumeCommand(thread: AgentThread): string {
  return thread.engine === "claude" ? `claude --resume ${thread.threadId}` : `codex resume ${thread.threadId}`;
}

export function recordThread(options: {
  readonly db: Database;
  readonly projectId: string;
  readonly thread: AgentThread;
  readonly folder: string;
}): void {
  const now = new Date().toISOString();
  options.db
    .query(
      "INSERT INTO threadLinks(projectId,engine,threadId,folder,first,last) VALUES(?,?,?,?,?,?) ON CONFLICT(projectId,engine,threadId) DO UPDATE SET last=excluded.last, folder=excluded.folder",
    )
    .run(options.projectId, options.thread.engine, options.thread.threadId, options.folder, now, now);
}

export function projectThreads(options: { readonly db: Database; readonly projectId: string }): ThreadLink[] {
  return options.db
    .query<{ engine: string; threadId: string; folder: string; first: string; last: string }, [string]>(
      "SELECT engine,threadId,folder,first,last FROM threadLinks WHERE projectId=? ORDER BY last DESC",
    )
    .all(options.projectId)
    .flatMap((row) => {
      const engine = threadEngines.find((candidate) => candidate === row.engine);
      return engine ? [{ ...row, engine, resume: resumeCommand({ engine, threadId: row.threadId }) }] : [];
    });
}
