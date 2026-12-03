---
name: shadowclone-projects
description: 'Use when work starts in a folder that may belong to a shadowclone project. Also use it when local coding sessions must work together. Requests include "continue the project", "pick up where we left off", "ask Codex to check this", and "add more workers". Reads the project context by path, writes a handoff, and uses the shadowclone project tools to delegate and read replies. Not for taking a change through pull request checks (use `shadowclone-work`).'
metadata:
  shadowclone-category: workflow
  shadowclone-section: workflow
  shadowclone-applies-when: when work starts in a folder or the user shares work across local agents
  shadowclone-always-on: "true"
---
# Shadowclone Projects

## Use when

A project is a ledger of one piece of work: its context, plans, decisions, handoffs, folders, and the threads that worked on it. It references any number of folders, Git or not, and a folder can belong to several projects. It does not limit where you work. Any agent can continue where the last session stopped. Use this skill when work starts in a folder, and when the user wants to involve another agent.

## Gates

1. Did you check for a project before task work? Run `shadowclone project here`, or call `shadowclone_project_context` with operation `here`. If it says that projects are off, skip this skill and never propose a project.
2. If several projects use the folder, did you ask the owner which one? Did you create or join a project only when the owner asked or agreed?
3. Did you read only the context files that the task needs, and take the plan step before you started it?
4. Before you stop, did you write a handoff in `sessions/`?
5. For live work, did you use the role that the project gave you, and keep session credentials in that session?
6. As a worker, did you send the lead a short update for each step that you took, finished, or gave back?

## Process

### Shared context

1. Run `shadowclone project here`.
   - If it says that projects are off, stop using this skill. Do not propose a project.
   - If it names one project, ask the owner if the task belongs to it.
   - If it lists several projects, ask the owner which one. Then run `shadowclone resume "<project>"`.
   - If no project uses the folder and the owner names a project in their own words, run `shadowclone project list`. Match the words to a name or a goal. If more than one matches, ask. Then run `shadowclone resume "<project>"`.
2. Read `project.md` in the context folder that the pointer names. Then read only the plans, decisions, and handoffs that the task needs.
3. If your sandbox blocks the context folder, call `shadowclone_project_context` with operation `read` and the relative file.
4. Follow `instructions.md`. A rule there applies to every agent in the project.
5. Before you start a plan step, run `shadowclone project board`. Take an open step with `shadowclone project claim "<start of the step>" --as "<your agent name>"`. If another session took it, choose another step. If several projects use the folder, add `--project "<project>"` to each board command.
6. When the step is done, check it in the plan (`- [x]`). Release a step that you stop without finishing: `shadowclone project release "<start of the step>"`.
7. Keep the current plan in `plans/` up to date at each milestone. Write a decision with its date and reason at the top of `decisions.md`.
8. Before you stop, write `sessions/<date>-<agent>-<slug>.md`: what changed, what is next, and the files that you read. Shadowclone commits it.
9. If the work also changes another folder, add it: `shadowclone project link "<project>" <folder>`.

### Start a project

1. Never create a project on your own. If no project fits and the task is new work, propose a name and a one-line goal to the owner.
2. Create it only after the owner agrees, or when the owner asks for one. Run `shadowclone project create "<name>" "<goal>"` in the folder where the work starts. That folder becomes the main folder.

### Live work

1. From native chat, call `shadowclone_project` with operation `open` for setup instructions. Use the names your client gives the project tools.
2. For setup, direct the owner to `shadowclone project open` for the local page or `shadowclone project tui` in the IDE terminal.
3. Prefer the session the owner already opened. If the owner requests a new session, use the host's launcher in the project directory.
   - In Rex, use `rex new --cwd "$PWD" -- codex` for Codex.
   - In cmux, use `cmux new-surface --type terminal --working-directory "$PWD" --command codex` in the selected workspace.
   - For Claude Code, use `claude` in the same command. For another harness, verify its installed launcher first.
4. In T3 Code, use its provider picker or its authorized orchestration tools to open a thread. Check that the thread has the local shadowclone MCP server.
5. For a hookless agent, the owner selects **IDE agent (MCP)** and **Get join code**. Use the owner's code or native hook invitation with operation `join`. Keep the returned member key out of chat replies and project files.
6. Read the project with `shadowclone_project_work` and action `read`. Use the project ID and member key from the join.
7. A project has one lead and any number of workers. A session never joins because it started in a project folder. When the owner or the lead asks you to join, run `shadowclone project join "<project>"`. You join as the lead if that seat is free, or else as a worker such as `worker-3`. The output gives the role and the invitation, and the lead gets a note. If the command says that the agent gives no thread id, ask the owner for a join code.
8. As lead, add an agent with `shadowclone project add-worker <project id> claude|codex|mcp`. Then start it, or ask the owner to tell a running session to join.
9. As lead, you own the result. The owner talks to you. Pass each worker the context from the owner that its step needs, with work action `thread` or `assign` and the worker's role as `recipient`. Reuse the request ID when you retry the same action.
10. As lead, read the updates that workers send to the project chat. Do not poll workers unless the owner asks. Use session operation `start` with a worker role only when the owner enabled local launch.
11. As worker, take a board step with work action `takeStep`, and give one back with `giveBackStep`. The project records your role, such as `worker-3`, as the holder. Send the lead a short `message` in the project chat when you finish a step or when something blocks you. The board also tells the lead each time that you take, finish, or give back a step.
12. As worker, read `inbox`, acknowledge the event with `ack`, then `claim` and `report` on its thread. Ask the lead, not the owner, for context.
13. Send direct replies with `message`, the incoming thread ID, and `replyTo`. Use `ask` for an owner decision. Use `wait` for more messages during an active turn.

## Example

**Situation:** The user opens Codex in a folder that Claude Code worked in yesterday, and says "continue the rate limits".
**Easy route:** Read the code again and guess where the last session stopped.
**Hidden cost:** The agent repeats research, changes a decision that the user already made, and leaves no record for the next session.
**Best route:** Run `shadowclone project here`. It lists two projects for the folder, so ask which one, then run `shadowclone resume "rate limits"`. Read `project.md`, the rate limits plan, and the last handoff. Continue from its next step, and write a handoff before you stop.
**Evidence:** The new handoff names the plan step that it finished, and the plan shows the same answers to the user's decisions.

## Guardrails

- Never paste the context into a commit, a pull request, or a file in the repository. The context stays in its folder.
- Never write credentials, tokens, or transcripts into context files.
- Shell access alone does not grant a project role. Never use the owner CLI to impersonate a participant.
- If the host cannot launch the requested harness, explain which connection it needs.

## Completion

- The project name, or the line that says no project uses the folder.
- Each project that you proposed, created, or joined, and the owner's answer.
- The context files that you read, and the path of the handoff that you wrote.
- For live work, your role, each worker's result and thread title, and each pending decision.
