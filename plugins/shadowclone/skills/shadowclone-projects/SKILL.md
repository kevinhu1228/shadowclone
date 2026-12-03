---
name: shadowclone-projects
description: 'Use when the owner names a shadowclone project, asks to start, lead, or continue one, or when this session holds a seat in one. Do not use it in any other session. Requests include "start a project for this", "continue the cart project", "lead the cart project", and "start a Codex worker for the tests". The lead starts workers, and only seated sessions work in the project. Not for a session that the owner did not bring into a project, and not for pull request checks (use `shadowclone-work`).'
metadata:
  shadowclone-category: workflow
  shadowclone-section: workflow
  shadowclone-applies-when: when the owner names a project or this session holds a seat in one
  shadowclone-always-on: "true"
---
# Shadowclone Projects

## Use when

A project is a ledger of one piece of work: its context, plans, decisions, handoffs, folders, and the threads that worked on it. The session that creates it is the lead. Only the lead adds workers, and it does that by starting a new worker session. A session that the owner did not bring into a project ignores projects, even in a project folder.

## Gates

1. Did the owner name a project or ask for one, or does this session hold a seat? If not, stop. Do not run `shadowclone project here` and do not read project context.
2. Did you create or lead a project only when the owner asked or agreed?
3. As lead, did you start each worker with `shadowclone project spawn`, and never ask another session to join?
4. Did you read only the context files that the task needs, and take the plan step before you started it?
5. Before you stop, did you write a handoff in `sessions/`?

## Process

The project store is in `~/.shadowclone/projects/`. If a `shadowclone` command fails with a permission error, run it again outside your sandbox.

### Start a project

1. Never create a project on your own. If the task is new work that needs several agents, propose a name and a one-line goal to the owner.
2. Create it only after the owner agrees, or when the owner asks for one. Run `shadowclone project create "<name>" "<goal>"` in the folder where the work starts. That folder becomes the main folder.
3. The command makes this session the lead. Follow the join line that it prints. If it says that this session is not the lead, give the owner its reason.

### Continue a project that the owner names

1. Run `shadowclone resume "<project>"`. If the owner's words do not match a name, run `shadowclone project list` and match a name or a goal. If more than one matches, ask.
2. Read `project.md` in the context folder that the pointer names. Then read only the plans, decisions, and handoffs that the task needs.
3. If your sandbox blocks the context folder, call `shadowclone_project_context` with operation `read` and the relative file.
4. Follow `instructions.md`. A rule there applies to every agent in the project.
5. Reading the context does not give you a seat. If the owner asks you to lead and the lead seat is free, run `shadowclone project lead "<project>"`.

### Lead

1. You own the result. The owner talks to you.
2. To show the owner the project page, run `shadowclone project open "<project>"` yourself. It opens the page in the owner's browser, prints the address, and returns. Give the owner the address.
3. To add a worker, run `shadowclone project spawn claude|codex "<task>"`. Write the task so that the worker needs no other context. A worker starts in your folder. Add `--folder <directory>` for another checkout.
   - By default, the worker opens in tmux, and the owner can watch it with the printed `tmux attach` command.
   - Add `--background` for a headless worker. It uses the agent's own permission settings, so it cannot ask for an approval. Its output goes to the printed log.
4. A project allows 4 live workers. If `spawn` says that the project has reached its worker limit, wait for a worker to end, or ask the owner to raise it.
5. Read the updates that workers send to project chat. Do not poll workers unless the owner asks. Pass each worker more context with work action `thread` or `assign` and the worker's role as `recipient`.
6. Never ask another session to join. Never use the owner CLI to act as a participant.

### Worker

1. Your first prompt gives your role and your task. Follow the project invitation that the session hook gives you, and keep the member key private.
2. Take a board step with `shadowclone project claim "<start of the step>"`, or with work action `takeStep`. Give it back with `shadowclone project release "<start of the step>"`, or with `giveBackStep`.
3. Send the lead a short `message` in project chat when you finish a step or when something blocks you. Ask the lead, not the owner, for context.
4. Read `inbox`, acknowledge each event with `ack`, then `claim` and `report` on its thread. Use `wait` for more messages during an active turn.

### Every seated session

1. When a plan step is done, check it in the plan (`- [x]`).
2. Keep the current plan in `plans/` up to date at each milestone. Write a decision with its date and reason at the top of `decisions.md`.
3. Before you stop, write `sessions/<date>-<agent>-<slug>.md`: what changed, what is next, and the files that you read. Shadowclone commits it.

## Example

**Situation:** The owner says "start a project for the cart rewrite, and have Codex write the tests".
**Easy route:** Ask another open Codex session to join the project, and tell it what to do.
**Hidden cost:** That session was working on something else. It now carries project context that it does not need, and the owner cannot tell which agents work on the project.
**Best route:** Run `shadowclone project create "Cart rewrite" "<goal>"` to become the lead. Then run `shadowclone project spawn codex "Write tests for the cart totals in src/cart. Report the failing cases."`, and tell the owner the `tmux attach` command.
**Evidence:** The project page lists the lead and `worker (Codex)` under **In this project**, and the other sessions in the folder under a separate heading.

## Guardrails

- Never paste the context into a commit, a pull request, or a file in the repository. The context stays in its folder.
- Never write credentials, tokens, or transcripts into context files.
- Shell access alone does not grant a project role.
- If the host cannot start the requested agent, say which tool it needs, such as tmux.

## Completion

- The project name, and your role in it, or the line that says that this session is not in a project.
- Each project that you proposed, created, or led, and the owner's answer.
- As lead, each worker that you started, its task, and its result.
- The context files that you read, and the path of the handoff that you wrote.
