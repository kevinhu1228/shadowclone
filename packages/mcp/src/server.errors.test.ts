import { expect, test } from "bun:test";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const failingServer = (serverFile: string) => `
import { serveMcp } from ${JSON.stringify(serverFile)};
await serveMcp({
  sessionTools: {
    list: [],
    run: async () => {
      throw new Error("The session store is locked.");
    },
  },
});
`;

test("a tool call that throws gets an error answer with its own request id", async () => {
  const home = await realpath(await mkdtemp(path.join(os.tmpdir(), "shadowclone-mcp-errors-")));

  try {
    const script = path.join(home, "failing.ts");

    await Bun.write(script, failingServer(path.join(import.meta.dir, "server.ts")));

    const server = Bun.spawn(["bun", script], {
      cwd: home,
      env: { ...process.env, HOME: home },
      stdin: "pipe",
      stdout: "pipe",
      stderr: "ignore",
    });
    const call = { name: "shadowclone_sessions", arguments: { operation: "list" } };

    server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/call", params: call })}\n`);
    server.stdin.end();

    const [line = ""] = (await new Response(server.stdout).text()).trim().split("\n");

    expect(JSON.parse(line)).toEqual({
      jsonrpc: "2.0",
      id: 7,
      error: { code: -32603, message: "The session store is locked." },
    });
    await server.exited;
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}, 30_000);
