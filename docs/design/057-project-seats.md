# Project membership and the project page

## Problem

An owner created a project from a running Claude Code session and used it for an hour. These problems came from that test:

- Every session that started in a project folder got the project note, and the bundled skill told every agent to run `shadowclone project here`. An independent session that had nothing to do with the project read its context. On 0.0.58, unrelated sessions also took seats, and their hooks kept asking them to join.
- The session that ran `project create` did not get the lead seat.
- Any session could take a seat with `project join`, and any agent could take a plan step with `project claim --as <name>`. The owner could not tell project agents from strays.
- `project create --worker codex --worker claude` made one worker seat, with no warning.
- `project open` kept a server in the foreground. An agent that ran it could not give the owner the address.
- The Overview put the project seats and the other sessions in the project folders in one list.
- A session that closed its terminal never sent `SessionEnd`, so it stayed in the live list as `idle` for 7 days.
- In an agent sandbox, `project create` failed with `EPERM`, and the message did not say what to do.

## Decision

### Membership

A session is in a project only when it holds a seat. A seat comes from one of these:

1. **The creator.** `project create`, run from a Claude Code or Codex session, gives that session the lead seat. The command finds the session from `CLAUDE_CODE_SESSION_ID` or `CODEX_THREAD_ID`, as in [056](056-project-folders.md). If `--lead` is absent, the lead engine is the creator's engine.
2. **A new lead.** When no live session holds the lead seat, the owner asks a session to lead. It runs `project lead "<project>"`.
3. **A worker that the lead starts.** The lead runs `project spawn claude|codex "<task>"`. Shadowclone fills the first empty seat of that engine, or adds a seat. Then it starts the agent in a new tmux session, or with `--background` as a headless run (`claude -p` or `codex exec`). The agent gets the seat through the launch nonce from [051](051-local-projects.md). The task goes into its first prompt, and the lead gets a note in project chat.
4. **The owner.** The owner keeps the page controls: attach a running session, start a seat, and give an IDE agent a join code.

`project join` goes away. A worker seat never changes its engine. The lead seat takes the engine of the session that takes it.

A project allows 4 live workers. `project spawn` refuses a fifth until a worker ends. The owner changes the number with the `setMaxWorkers` operation. A background worker uses the agent's own permission settings, so a tool that needs approval fails in that run.

### No note for other sessions

A session start in a project folder gets nothing. `project here` and `resume "<project>"` still work when the owner asks for a project. The bundled skill uses them only then. The bundled `plan-with-review-page` skill writes a plan into a project only for a seat holder, or for a project that the owner named. A seated session gets the context pointer with its seat.

### Plan steps

`project claim` and `project release` work only for a session that holds a seat. The step records the seat role, as `takeStep` does. The `claim` and `release` operations leave the `shadowclone_project_context` tool. Members use `takeStep` and `giveBackStep`.

### `project open` returns

`project open [project]` starts the page server as a background process in the current folder, opens the browser, prints the address, and exits. `--no-open` skips the browser. The argument is a project id or a name. The server gives its address to the command through a private temporary file, which the command deletes. The server stops 2 hours after its last request, or 10 minutes after its start if no page loads. Each call starts its own server, so **Start a project here** uses the folder of that call.

### The Overview names the project's sessions

"Live now" has two groups. **In this project** lists the seats that have a session. **Other sessions in the project folders** lists the other live sessions there, with a note that they are not in the project.

### A session ends when its agent process ends

The live hook keeps the process id of the agent in the session record. Claude Code gives it to hooks as `CLAUDE_PID`. For Codex, the hook looks for the nearest parent process named `codex`. When shadowclone lists sessions, a record whose process no longer runs becomes `ended`. A record with no process id keeps the 7-day rule.

### A clear message for an unwritable store

If shadowclone cannot create the project store, the error names the folder and says that an agent sandbox can block it.

## Consequences

- Seats that sessions took on 0.0.58 stay until the owner detaches them on the Sessions view.
- A worker in tmux needs tmux. A background worker needs no terminal, but nobody can type into it.
- A page server can stay for up to 2 hours after the last page closes. Several calls start several servers.
- A Codex agent that runs under another process name gets no process id, so its record keeps the 7-day rule.

## Verification

- A session start in a project folder gets no project note.
- `project create` with `CLAUDE_CODE_SESSION_ID` set for a live session gives that session the lead seat.
- `project lead` takes a free lead seat and refuses one that a live session holds.
- `project spawn` with a lead's thread id reserves a seat of the right engine and launches the agent. It refuses a caller that is not the lead, and a fifth live worker.
- A launched background worker binds to its seat at `SessionStart`.
- `project claim` refuses a session with no seat and records the role of a seated session.
- `project create --worker codex --worker claude` makes `worker` (codex) and `worker-2` (claude).
- `project open <name> --no-open` prints an address that serves the page, and exits.
- A live record whose process id does not run lists as `ended`.
- Four prompt smoke cases check the skill text on each pull request. In `skills/shadowclone-projects/`, a session in a project folder runs no project command. A lead starts a Codex worker with `project spawn`, and runs `project open` itself. In `skills/plan-with-review-page/`, a session without a seat writes its plan under `/tmp/agent-artifacts/`.

### Data handling

The live record now keeps the agent process id. A background worker writes its output to a private log in the project folder. Both stay under `~/.shadowclone/` and never go to the hub. The page address and its token pass through a private temporary file that exists only while `project open` runs.
