# What is shadowclone

shadowclone is a control plane for coding agents. Your agents do the work. shadowclone controls what each agent knows, what it works on, and where it runs. It does this the same way for Claude Code, Codex, Cursor, Pi, Antigravity, and OpenCode.

## The problem

Each coding agent keeps its own rules, memory, and threads:

- Claude Code reads `CLAUDE.md` and `.claude/skills`. Codex reads `AGENTS.md` and `.agents/skills`. Cursor, Pi, Antigravity, and OpenCode each read their own folders.
- A correction that you give in one agent stays in that agent.
- A plan lives in the thread of the agent that wrote it.
- A background run needs its own setup, with its own copy of your rules.

If you use more than one agent, you are the only link between them. You copy prompts, repeat corrections, and explain the work again after each switch.

## What "control plane" means

A control plane is the part of a system that decides and coordinates. Another part does the work. In a network, routers move the packets, and the control plane tells them where to send them.

Here, your coding agents do the work. They read code, write code, and run tools. shadowclone is the part above them. It keeps your rules, your work, and your runs in one place on your machine, and it gives them to every agent that you use.

```mermaid
flowchart TB
  subgraph CP["shadowclone: the control plane"]
    K["What they know: skills, instructions, learning"]
    W["What they work on: projects, plans, the board, handoffs"]
    R["Where they run: this machine, clones, GitHub, your phone"]
  end
  CP --> A1["Claude Code"]
  CP --> A2["Codex"]
  CP --> A3["Cursor"]
  CP --> A4["Pi"]
  CP --> A5["Antigravity"]
  CP --> A6["OpenCode"]
  A1 -. "corrections, with your consent" .-> K
  A2 -. "corrections, with your consent" .-> K
```

## The three parts

The Overview page of `shadowclone project open` shows each part with its count and a link to its page.

![The Overview page: 9 skills in every agent, 2 projects, and no clone that needs you](assets/overview.jpg)

### What they know

How should my agents work?

- **shadowclone skills.** 16 skills for planning, debugging, implementation, tests, verification, review, and projects. You pick the ones that you want on the skill map. See [agent builds](guides/agent-builds.md).
- **One source, every format.** shadowclone writes your skills and short instructions into the files that each agent reads. Use a personal build, a private build for one repository, or a shared build that a team commits.
- **Learning.** If you allow it, shadowclone reads your past sessions and turns repeated corrections into rules. One session can give an explicit rule. An inferred pattern needs three independent sessions. See the [learning guide](guides/learning.md).
- **Maintenance.** Background learning reviews new rules after each session. Every change is a file that you can read, edit, and undo. See [skill maintenance](guides/skills.md).

### What they work on

What is the work, and who does which part?

- **Projects.** A project is a private Git folder on your machine with the goal, the rules, the plans, the decisions, and a handoff from each session. Any agent can read it by path.
- **A lead and workers.** The session that creates a project is its lead. The lead starts Claude Code and Codex workers. Another MCP client joins with a one-time code.
- **A shared board.** The open steps of every plan make the board. An agent takes a step before it starts, so two agents never start the same work.
- **What needs you.** Decisions in plans, questions from clones, and finished clone pull requests wait in one list.

See the [projects guide](guides/projects.md).

### Where they run

Where does the work happen, and how do I reach it?

- **This machine.** The lead starts workers in tmux or in the background.
- **Clones.** A clone runs Claude Code or Codex as you, in Docker on a machine that you own, with your skills and your plan or key. It stops at a draft pull request with green CI. See [clones](guides/clones.md).
- **GitHub.** The Actions bot runs your skills in GitHub Actions for your team, on one provider API key. See the [Actions bot guide](guides/actions-bot.md).
- **Reviews.** Review a pull request on your machine, follow a guided review, or tag the bot on GitHub. See [reviews](guides/reviews.md).
- **Your phone.** The hub lets you check and answer your clones and projects from the Claude app or any MCP client. See the [hub guide](guides/hub.md).

## What shadowclone is not

1. **Not a coding agent and not a model.** It writes no code. Your agents do the work, on your plans or your keys.
2. **Not a harness.** A harness is the program that runs an agent. Examples are a terminal, an IDE, cmux, T3 Code, and Rex. shadowclone works inside the harness that you use.
3. **Not only a skills library.** shadowclone skills is the library. The control plane delivers the skills, keeps them current, shares the work, and starts the runs.
4. **Not a hosted service.** It needs no account and no server, and it sends no telemetry. See [privacy](../PRIVACY.md).

## Who it is for

1. You use more than one coding agent, or you want to.
2. You use more than one harness across those agents.
3. You find it hard to keep your skills and instructions current.
4. You do not want to explain the same thing to your agents again and again.
5. You like Claude Projects, with many threads on one problem, and you want that across agents.

## Start

Paste this line into any of the six agents. The agent installs and configures shadowclone in about 5 minutes:

```text
Set up shadowclone: https://raw.githubusercontent.com/theonly1me/shadowclone/main/plugins/shadowclone/skills/setup-shadowclone/SKILL.md
```

Read [why I built shadowclone](motivation.md), or go to the [documentation index](README.md).
