export type Layer = "agents" | "know" | "work" | "run";
export type ChipKind = "agent" | "plane" | "item";

export type Chip = {
  readonly id: string;
  readonly kind: ChipKind;
  readonly layer: Layer;
  readonly text: string;
  readonly stillText: string;
  readonly x: number;
  readonly z: number;
};

export type Moment = {
  readonly chip: string;
  readonly scene: number;
  readonly from: number;
  readonly to: number;
  readonly text?: string;
};

export type Pulse = {
  readonly from: string;
  readonly to: string;
  readonly scene: number;
  readonly start: number;
  readonly end: number;
};

export const sceneSeconds = 5;
export const sceneCount = 3;
export const layerSpacing = 1.9;
export const slabWidth = 7.2;
export const slabDepth = 2.6;

export const layerHeights: Readonly<Record<Layer, number>> = {
  agents: -1.5 * layerSpacing,
  know: -0.5 * layerSpacing,
  work: 0.5 * layerSpacing,
  run: 1.5 * layerSpacing,
};

export const sceneLayers: readonly Layer[] = ["know", "work", "run"];

export const captions: readonly string[] = [
  "What they know: a correction in Codex becomes a skill for every agent.",
  "What they work on: one plan and one board, with a step for each agent.",
  "Where they run: workers here, clones in Docker, the bot on GitHub, and your phone.",
];

export const stillCaption = "What they know, what they work on, and where they run.";

const agentNames = ["Claude Code", "Codex", "Cursor", "Pi", "Antigravity", "OpenCode"] as const;

function agentChip(options: { readonly name: string; readonly index: number }): Chip {
  return {
    id: options.name,
    kind: "agent",
    layer: "agents",
    text: options.name,
    stillText: options.name,
    x: -1.15 + options.index * 0.9,
    z: options.index % 2 === 0 ? -0.85 : 0.75,
  };
}

function item(options: { readonly id: string; readonly layer: Layer; readonly x: number; readonly z: number; readonly stillText?: string }): Chip {
  return { id: options.id, kind: "item", layer: options.layer, text: options.id, stillText: options.stillText ?? options.id, x: options.x, z: options.z };
}

function plane(options: { readonly layer: Layer; readonly text: string }): Chip {
  return { id: `plane-${options.layer}`, kind: "plane", layer: options.layer, text: options.text, stillText: options.text, x: -3.45, z: 1.15 };
}

export const chips: readonly Chip[] = [
  plane({ layer: "agents", text: "Your agents" }),
  plane({ layer: "know", text: "What they know" }),
  plane({ layer: "work", text: "What they work on" }),
  plane({ layer: "run", text: "Where they run" }),
  ...agentNames.map((name, index) => agentChip({ name, index })),
  item({ id: "corrections", layer: "know", x: 0.05, z: 0.85 }),
  item({ id: "learning", layer: "know", x: 1.35, z: -0.85 }),
  item({ id: "16 skills", layer: "know", x: 2.6, z: 0.85, stillText: "skill updated" }),
  item({ id: "plan", layer: "work", x: 0.05, z: 0.85, stillText: "plan: 3 steps" }),
  item({ id: "board", layer: "work", x: 1.35, z: -0.85, stillText: "3 steps taken" }),
  item({ id: "handoffs", layer: "work", x: 2.6, z: 0.85 }),
  item({ id: "this machine", layer: "run", x: 0.05, z: 0.85, stillText: "worker started" }),
  item({ id: "clone in Docker", layer: "run", x: 1.15, z: -0.85, stillText: "PR #43, CI green" }),
  item({ id: "GitHub Actions", layer: "run", x: 2.4, z: 0.85 }),
  item({ id: "your phone", layer: "run", x: 3.3, z: -0.85, stillText: "2 need you" }),
];

const agentArrivals: readonly Moment[] = agentNames.map((name, index) => ({
  chip: name,
  scene: 0,
  from: 3.4 + index * 0.08,
  to: 4.7,
}));

const skillDrops: readonly Pulse[] = agentNames.map((name, index) => ({
  from: "16 skills",
  to: name,
  scene: 0,
  start: 2.4 + index * 0.08,
  end: 3.4 + index * 0.08,
}));

export const moments: readonly Moment[] = [
  { chip: "Codex", scene: 0, from: 0.2, to: 0.9 },
  { chip: "corrections", scene: 0, from: 0.4, to: 1.4 },
  { chip: "learning", scene: 0, from: 1.3, to: 2.2, text: "learning: 1 rule" },
  { chip: "16 skills", scene: 0, from: 2.2, to: 4.8, text: "skill updated" },
  ...agentArrivals,
  { chip: "Claude Code", scene: 1, from: 0.2, to: 4.8, text: "Claude Code, lead" },
  { chip: "plan", scene: 1, from: 1.2, to: 4.8, text: "plan: 3 steps" },
  { chip: "board", scene: 1, from: 2.0, to: 3.5, text: "3 steps open" },
  { chip: "board", scene: 1, from: 3.5, to: 4.8, text: "3 steps taken" },
  { chip: "Codex", scene: 1, from: 3.2, to: 4.6 },
  { chip: "Cursor", scene: 1, from: 3.5, to: 4.6 },
  { chip: "handoffs", scene: 1, from: 4.4, to: 4.9, text: "handoff: Codex" },
  { chip: "Claude Code", scene: 2, from: 0.1, to: 1.9 },
  { chip: "this machine", scene: 2, from: 1.0, to: 4.8, text: "worker started" },
  { chip: "clone in Docker", scene: 2, from: 1.8, to: 3.0, text: "clone working" },
  { chip: "clone in Docker", scene: 2, from: 3.0, to: 4.8, text: "PR #43, CI green" },
  { chip: "GitHub Actions", scene: 2, from: 3.6, to: 4.8, text: "bot review" },
  { chip: "your phone", scene: 2, from: 4.2, to: 4.9, text: "2 need you" },
];

export const pulses: readonly Pulse[] = [
  { from: "Codex", to: "corrections", scene: 0, start: 0.4, end: 1.0 },
  { from: "corrections", to: "learning", scene: 0, start: 1.0, end: 1.4 },
  { from: "learning", to: "16 skills", scene: 0, start: 1.7, end: 2.2 },
  ...skillDrops,
  { from: "Claude Code", to: "plan", scene: 1, start: 0.4, end: 1.2 },
  { from: "plan", to: "board", scene: 1, start: 1.4, end: 2.0 },
  { from: "board", to: "Claude Code", scene: 1, start: 2.2, end: 2.9 },
  { from: "board", to: "Codex", scene: 1, start: 2.5, end: 3.2 },
  { from: "board", to: "Cursor", scene: 1, start: 2.8, end: 3.5 },
  { from: "Codex", to: "handoffs", scene: 1, start: 3.8, end: 4.4 },
  { from: "Claude Code", to: "this machine", scene: 2, start: 0.3, end: 1.0 },
  { from: "Claude Code", to: "clone in Docker", scene: 2, start: 1.1, end: 1.8 },
  { from: "clone in Docker", to: "GitHub Actions", scene: 2, start: 3.0, end: 3.6 },
  { from: "clone in Docker", to: "your phone", scene: 2, start: 3.6, end: 4.2 },
];

export const compactText: Readonly<Record<string, string>> = {
  "Your agents": "Agents",
  "What they know": "Know",
  "What they work on": "Work on",
  "Where they run": "Run",
  "learning: 1 rule": "1 rule",
  "16 skills": "skills",
  "skill updated": "updated",
  "plan: 3 steps": "plan",
  "3 steps open": "3 open",
  "3 steps taken": "3 taken",
  "handoff: Codex": "handoff",
  "this machine": "machine",
  "worker started": "worker",
  "clone in Docker": "clone",
  "clone working": "clone",
  "PR #43, CI green": "PR #43",
  "GitHub Actions": "GitHub",
  "bot review": "review",
  "your phone": "phone",
  "2 need you": "2 for you",
  "Claude Code, lead": "Claude Code",
};
