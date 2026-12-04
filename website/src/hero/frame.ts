import { easeInOut, easeOut } from "./easing";
import { type Chip, captions, type Layer, moments, pulses, sceneCount, sceneLayers, sceneSeconds, stillCaption } from "./story";

export type ChipLook = {
  readonly text: string;
  readonly lit: boolean;
  readonly dim: boolean;
};

export type PulseLook = {
  readonly from: string;
  readonly to: string;
  readonly progress: number;
};

export type Frame = {
  readonly seconds: number;
  readonly caption: string;
  readonly intro: number;
  readonly focus: (layer: Layer) => number;
  readonly chip: (chip: Chip) => ChipLook;
  readonly pulses: readonly PulseLook[];
};

const introSeconds = 1.2;
const focusSeconds = 0.45;

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function focusFor(options: { readonly layer: Layer; readonly scene: number; readonly local: number }): number {
  if (options.layer === "agents") return 1;
  const active = sceneLayers[options.scene] === options.layer;
  const rise = easeOut(clamp(options.local / focusSeconds));
  const fall = easeOut(clamp((options.local - (sceneSeconds - focusSeconds)) / focusSeconds));
  return active ? rise * (1 - fall * 0.6) : 0;
}

function chipLook(options: { readonly chip: Chip; readonly scene: number; readonly local: number }): ChipLook {
  const mine = moments.filter((moment) => moment.chip === options.chip.id && moment.scene === options.scene);
  const lit = mine.some((moment) => options.local >= moment.from && options.local < moment.to);
  const started = mine.filter((moment) => moment.text !== undefined && options.local >= moment.from);
  const latest = started.at(-1);
  const layerActive = options.chip.layer === "agents" || sceneLayers[options.scene] === options.chip.layer;
  return {
    text: latest?.text ?? options.chip.text,
    lit,
    dim: !layerActive && options.chip.kind === "item",
  };
}

function pulseLooks(options: { readonly scene: number; readonly local: number }): readonly PulseLook[] {
  return pulses
    .filter((pulse) => pulse.scene === options.scene && options.local >= pulse.start && options.local < pulse.end)
    .map((pulse) => ({
      from: pulse.from,
      to: pulse.to,
      progress: easeInOut((options.local - pulse.start) / (pulse.end - pulse.start)),
    }));
}

export function liveFrame(seconds: number): Frame {
  const looped = seconds % (sceneSeconds * sceneCount);
  const scene = Math.floor(looped / sceneSeconds);
  const local = looped - scene * sceneSeconds;
  return {
    seconds,
    caption: captions[scene] ?? stillCaption,
    intro: easeOut(clamp(seconds / introSeconds)),
    focus: (layer) => focusFor({ layer, scene, local }),
    chip: (chip) => chipLook({ chip, scene, local }),
    pulses: pulseLooks({ scene, local }),
  };
}

export function stillFrame(): Frame {
  return {
    seconds: 0,
    caption: stillCaption,
    intro: 1,
    focus: () => 0.55,
    chip: (chip) => ({ text: chip.stillText, lit: chip.stillText !== chip.text, dim: false }),
    pulses: [],
  };
}
