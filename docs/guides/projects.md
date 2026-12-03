# Projects

A project is a ledger of one piece of work. It keeps the context, plans, decisions, and handoffs for every agent that you use. It also lists the folders that the work uses and the agent threads that worked on it. One lead and any number of Claude Code, Codex, and Cursor agents can work in it at the same time. A new session starts where the last one stopped. A project does not limit where an agent works. Shadowclone is not a harness. Each agent stays in its own tool.

## Start a project

1. In the folder where the work starts, run `shadowclone project create "<name>" "<goal>"`. Or open `shadowclone project open` and select **Start a project here**. The folder does not need to be a Git checkout. The command prints the project ID and the command that opens it. Add `--json` to print the full project record.
2. That folder is the main folder of the project. If the work also changes another folder, run `shadowclone project link "<name>"` in it, or give the folder: `shadowclone project link "<name>" ~/code/docs-site`. To remove a folder, run `shadowclone project unlink "<name>" <folder>`.
3. Any number of projects can use the same folder. Each project is one piece of work, not one repository.
4. Shadowclone keeps the context in a private Git folder: `~/.shadowclone/projects/<project-id>/context/`.

| File | What it holds |
| --- | --- |
| `project.md` | What the project is, and where it is now |
| `instructions.md` | Rules that every agent follows in this project |
| `plans/` | One Markdown file for each plan |
| `decisions.md` | Each decision, with its date and its reason |
| `sessions/` | One handoff for each session |
| `files/` | Designs, images, and references |

## How agents use it

An agent gets the path of the context, never its text. It reads only the files that its task needs.

- **With live sessions on:** a Claude Code or Codex session that starts in a project folder, or below it, gets a short note. The note names the project and the context path. If several projects use the folder, the note lists each name and goal and tells the agent to ask you which one.
- **With the bundled skill:** the `shadowclone-projects` skill tells any agent to run `shadowclone project here` before task work.
- **By name:** tell the agent the project in your own words, such as "continue the cart fix project". The agent runs `shadowclone project list`, which prints each project's name, goal, folders, and last activity, and finds the match.
- **In any other agent:** paste `shadowclone resume "<name>"`. It prints the same note.
- **In a sandbox:** an agent that cannot read the context folder calls the `shadowclone_project_context` MCP tool.

An agent never creates a project on its own. If no project fits and the task is new work, the skill lets it propose a name and a goal. It creates the project only after you agree.

To turn projects off, run `shadowclone project off`. Then `shadowclone project here` says that projects are off, sessions get no note, and agents do not propose or join projects. Run `shadowclone project on` to turn them on again.

Before an agent stops, it writes a handoff in `sessions/`. When a live session stops, shadowclone commits the changes in the context folder of each project that uses its folder. Each of your edits is one commit too. Shadowclone redacts recognized secrets before each commit.

## Share the work between agents

The board shows the steps of every plan in the project. An open step (`- [ ]`) is free. A step that a session took shows that session's name. A checked step (`- [x]`) is done.

1. An agent runs `shadowclone project board` to see the steps.
2. It takes a step with `shadowclone project claim "<start of the step>" --as "<agent name>"`. If another session has it, the command names that session and takes nothing. A claim needs a session name, so that other agents know who took the step. The name is free text, so use it for agents outside the project. A project member takes a step with its member key instead (see below).
3. If several projects use the folder, the board commands list them and take nothing. Add `--project "<name>"` to name one.
4. It checks the step in the plan when the work is done, or runs `shadowclone project release "<start of the step>"` when it stops early.

A claim ends after 24 hours. An agent without a shell uses the `board`, `claim`, and `release` operations of the `shadowclone_project_context` MCP tool. Your phone shows the open work of each project on the hub board.

## Read and edit on the local page

Run `shadowclone project open`. The start page lists what needs you across all projects, then one card for each project. The queue shows plan decisions and live session questions. It also shows clone questions that you answer there, clone pull requests ready for review, and folders that a session used without a project. Add such a folder to a project, or dismiss it.

- **Overview:** where the project is, what needs you, the live sessions, the latest handoffs, and the note that agents get.
- **Plans:** each plan file. Open a plan to read the part for you or the part for the next agent. Click any part to edit it as Markdown. Click outside it to save, or press Esc to cancel. Answer a decision with one click. If an agent changed the file while you edited it, the page shows both versions and you keep one.
- **Board:** the plan steps that are open, in progress, and done. An agent takes a step before it starts, so no other agent starts the same work.
- **Sessions:** the handoffs of past sessions, the threads that worked on the project, and the live sessions, as the sections below describe. Each thread shows its folder and the command that reopens it, such as `claude --resume <id>`. Shadowclone keeps only that pointer, never the transcript.
- **Knowledge:** the instructions, the decisions, the files, and the folders. Add or remove a folder there.

![The Sessions view: the lead and its workers, and project chat with the updates that workers send](../assets/project-sessions.jpg)

## Work with many agents at once

A project has one lead and any number of workers. Each one can be Claude Code, Codex, or an IDE agent such as Cursor.

- **You talk to the lead.** Give the lead your context and goals. The lead passes each worker the context that its step needs, and it owns the result.
- **A session joins when you ask.** Turn on live sessions. Then tell a running Claude Code or Codex session "join the cart fix project". It runs `shadowclone project join "<name>"`, which gives a seat to the thread that ran it. It fills the empty first worker seat, or else gets a new one such as `worker-3`. If no session holds the lead seat, a session of the lead's engine becomes the lead. The lead gets a note such as "Codex joined as worker-3 in shop". A session never joins because it started in a project folder. A worker can use its own checkout or worktree.
- **The lead adds agents.** The lead, or you, runs `shadowclone project add-worker <id> claude|codex|mcp`. Then start the agent on the **Sessions** view, or tell a running session to join.
- **Add an IDE agent.** Select **Add an IDE agent worker** on the **Sessions** view, or run `shadowclone project add-worker <id> mcp`. Give the one-time code to the agent.
- **Workers take steps under their role.** A worker uses the `takeStep` and `giveBackStep` actions of `shadowclone_project_work`. The project records its role and engine, such as `worker-3 (Codex)`, and only that worker or you can give the step back.
- **Workers report on their own.** The lead gets a one-line update in project chat for each change. A change is a worker that joins, takes a step, finishes a step, gives a step back, or ends its session. The lead does not poll the workers unless you ask.
- **Remove a worker.** Select **Remove** on an added worker. Its threads stay in the history.

shadowclone does not create branches or worktrees for workers. Claims stop two agents from taking the same step, but not from editing the same files. Decide how workers share the repository, and tell the lead.

The live pair from [`shadowclone live pair`](hub.md#let-two-sessions-talk) stays between the lead and the first worker. Other workers use project threads.

### Stay in your IDE

Ask your agent, “Use shadowclone Projects and have Codex check the cart calculation.” The Projects skill ships with the plugin and with every agent build.

1. In a project, select **IDE agent (MCP)** for any role that uses an existing IDE thread.
2. On the same machine, configure that agent to run the local MCP server with command `shadowclone` and argument `mcp`.
3. Select **Get join code** on the intended seat. Paste the instruction into that agent's private session. It expires after five minutes.
4. Keep talking to the lead. The lead assigns the step. The worker uses its inbox, claims the step and reports the result.

You can also run `shadowclone project invite <id> <role>` in your terminal, with a role such as `lead`, `worker`, or `worker-2`. Issuing another code replaces the unused code. Detaching the seat revokes its member key. This connection works with live session capture off. The selected agent and its provider can see the code you give them.

| Host | Start or reuse your agent |
| --- | --- |
| Rex | Use the current terminal, or run `rex new --cwd "$PWD" -- codex` for a new Codex session. Use `claude` to start Claude Code. [Rex CLI](https://www.superlogical.com/rex/docs/reference/cli) |
| cmux | Use the current surface, or run `cmux new-surface --type terminal --working-directory "$PWD" --command codex` inside the workspace. [cmux CLI](https://github.com/manaflow-ai/cmux/blob/main/docs/cli-contract.md) |
| T3 Code | Open a thread with your chosen provider. An authorized external lead can use T3 Code's own MCP tools to launch a supported provider thread. The new agent needs the local shadowclone MCP server to join. [T3 Code outside agents](https://github.com/pingdotgg/t3code/blob/main/docs/user/outside-agents.md) |
| Other MCP clients | Start the agent in its own host. Give its thread access to the local server and a code for the selected seat. |

If the IDE shows a tool approval, approve the requested Projects operation in that IDE. A remote-only client needs access to an MCP server on the project machine. Project messages never use the hub.

### Attach or launch native sessions

1. Install the shadowclone MCP plugin in Claude Code and Codex.
2. Run `shadowclone live enable`. Live hooks record session status and the last agent message. Your connected hub can already read these summaries.
3. Start or restart the native sessions in the project folder. If you use Codex, approve the installed hooks.
4. Run `shadowclone project open` in that directory. Select **Start a project here**. Enter a name and a task, such as “Find the checkout delay and test the fix.”
5. Choose the lead and first worker engines. Either engine can lead. To start a missing session, select **Allow local agent launches**.
6. Select **Create project**. For each role, choose the intended session and select **Attach session**. Or select **Start here** to run that engine in tmux.
7. Send “Read my project inbox” in each attached native session. Its next top-level hook gives that agent a private invitation. Keep the invitation in that session.
8. Message the lead in **Project chat**. Ask it to investigate the delay and assign the reproduction to a worker.

The lead can assign steps under your goal. A change of scope needs your decision. Native permission and login prompts stay in the original terminal. A project-launched agent uses its own provider account.

### Follow a thread

Select a thread to see its recipient, messages, and assignment state. **Talk to the lead** opens a separate topic with the lead. A worker report links back to its source from project chat. An idle native session receives queued messages on its next hook or inbox poll. Return to that session to start another turn.

Answer a project decision in **Decisions** or in the terminal view. Opening another view preserves the lead and the conversation. Select a file to read its saved revision. Documents that sessions publish live in `~/.shadowclone/projects/<project-id>/library/`.

## Use the terminal or native chat

- Run `shadowclone project tui` to create or choose a project with the keyboard. Enter `refresh` to see new replies. Enter `quit` to leave the agents running.
- Run `shadowclone project list` for each project's name, goal, folders, and last activity. Add `--json` for the full index with the available sessions. Run `shadowclone project status <id> --json` for a saved snapshot.
- Ask your enrolled native agent to read the project, inspect a worker thread, publish a plan, or ask you for a decision. The agent uses the local shadowclone MCP tools.
- To inspect a launched agent, use the tmux command shown under its role. Detaching from a project revokes the member credential. Reattach a replacement and explicitly reassign its unfinished work.

## Keep or remove a project

Archive a project with `shadowclone project action <id> '{"operation":"archive"}'`. Archive keeps history and revokes both memberships. To remove an archived project, use `shadowclone project action <id> '{"operation":"remove","confirm":"<id>"}'`. Replace both placeholders with the project ID.

Copy locally edited documents and extra files to a safe location before removal. The removal command refuses to delete them, and it refuses a context folder that has uncommitted edits. The project store stays separate from learning and from the hub.

Open a plan in **Project files** and select **Accept this plan**. The project keeps that exact revision until you accept another. Select **Edit revision** to save a correction. The previous revision stays readable.
