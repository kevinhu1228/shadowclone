# Projects that reference folders

> [057](057-project-seats.md) replaces the start note, `project join`, and claims by name. The folder and thread pointer parts still apply.

## Problem

[052](052-shared-projects.md) links a project to repository remotes, and a remote links to one project at a time. Two pieces of work in one repository cannot be two projects. A folder that is not a Git checkout cannot be part of a project.

[054](054-many-agents.md) joins every Claude Code or Codex session that starts in a linked checkout. A session that starts in a repository for another task joins the project anyway.

A project keeps no list of the threads that worked on it. Handoffs name a session in free text, and a seat lasts only while its session is attached.

## Decision

A project is a ledger of one piece of work. It holds the context store from 052, the folders that the work uses, and a pointer to each agent thread that worked on it. It does not limit where an agent works.

### Folders

A project references any number of folders, Git or not. The folder where the owner starts the project is its main folder. Any number of projects can reference the same folder. The catalog keeps each reference as a real path in `sources(projectId, folder, main, added)`. Remote links and remote suggestions go away. No project used them in a release that needs a migration, so the remote tables drop with no conversion.

A folder matches a project when the folder is one of its sources or is inside one. `shadowclone project here` and the start note list every match:

- One match gives the context note from 052.
- Several matches list each project's name, goal, and last update. The note tells the agent to ask the owner which project the task belongs to.
- No match gives nothing, and the folder becomes a suggestion in the owner's queue.

`project board`, `claim`, and `release` take `--project`. When several projects match and none is named, they list the matches and take nothing. The `shadowclone_project_context` tool takes `project` for the same reason.

### Joining

A session never joins a project because of its folder. It joins in two ways:

1. The owner asks the agent to join, for example "join the cart fix project". The agent runs `shadowclone project join "<project>"`. Claude Code gives each command `CLAUDE_CODE_SESSION_ID`, and Codex gives `CODEX_THREAD_ID`. The command finds the live session from that id and gives it a seat, so the seat binds to the thread that ran the command. The lead gets a note in project chat.
2. The lead adds an agent with the `addWorker` operation, then starts it or asks the owner to give it a join code.

An agent with no thread id in its environment uses a join code from the project page, as in 051.

### Thread pointers

The catalog keeps `threadLinks(projectId, engine, threadId, folder, first, last)`. A thread joins the ledger when it runs `project join`, `resume <project>`, `claim`, or `release` with a thread id in its environment. The Sessions view lists each thread with the command that reopens it, such as `claude --resume <id>`. The pointer is the only record. Shadowclone never reads or copies a transcript.

### Turning projects off

`shadowclone project off` writes a marker in the projects folder. While it exists, `project here` prints "shadowclone projects are off", the start note is empty, and the context tool says the same. Agents never propose a project then. `shadowclone project on` removes the marker.

## Consequences

- The start note no longer gives an invitation. A session that wants a seat runs `project join` when the owner asks.
- A source high in the tree, such as the home folder, matches every session below it. The note lists the match, so the owner can see it and unlink it.
- An agent can run `project join` without an owner request. The lead gets a note for each join, the Sessions view shows it, and the owner can remove the seat.

## Verification

Integration tests use a temporary home and synthetic folders:

- Two projects that reference one folder both appear in `project here`, and a session start in that folder joins neither.
- `project claim` with no `--project` in that folder lists both and takes nothing.
- A folder that is not Git gives its project's note.
- `project join` with `CLAUDE_CODE_SESSION_ID` set binds that live session, notifies the lead, and records a thread pointer.
- With projects off, `project here` prints "shadowclone projects are off" and the start note is empty.

### Data handling

The catalog already stored the main folder of each project and the folder of each seat. It now also stores the other source folders and the native thread ids of threads that joined. Both stay in the private catalog under `~/.shadowclone/projects/`. The hub board gets no folder paths and no thread ids.
