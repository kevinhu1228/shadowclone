import type { Frame } from "./frame";
import type { ScreenPoint } from "./scene";
import { type Chip, chips, compactText } from "./story";

type Label = {
  readonly chip: Chip;
  readonly element: HTMLSpanElement;
  text: string;
  state: string;
};

export type HeroLabels = {
  readonly update: (options: { readonly frame: Frame; readonly points: ReadonlyMap<string, ScreenPoint> }) => void;
};

function stateOf(options: { readonly lit: boolean; readonly dim: boolean }): string {
  if (options.lit) return "lit";
  return options.dim ? "dim" : "rest";
}

export function mountLabels(options: { readonly layer: HTMLElement; readonly caption: HTMLElement | null }): HeroLabels {
  const labels: readonly Label[] = chips.map((chip) => {
    const element = document.createElement("span");
    element.className = `scene-chip is-${chip.kind}`;
    element.textContent = chip.text;
    options.layer.append(element);
    return { chip, element, text: chip.text, state: "rest" };
  });
  let caption = "";
  let compact = options.layer.clientWidth < 520;
  new ResizeObserver(() => {
    compact = options.layer.clientWidth < 520;
  }).observe(options.layer);
  return {
    update: ({ frame, points }) => {
      for (const label of labels) {
        const point = points.get(label.chip.id);
        const look = frame.chip(label.chip);
        const text = compact ? (compactText[look.text] ?? look.text) : look.text;
        if (text !== label.text) {
          label.text = text;
          label.element.textContent = text;
        }
        const state = stateOf(look);
        if (state !== label.state) {
          label.state = state;
          label.element.dataset.state = state;
        }
        label.element.style.opacity = point?.visible ? String(frame.intro) : "0";
        const shift = label.chip.kind === "plane" ? "0" : "-50%";
        label.element.style.transform = `translate(${Math.round(point?.x ?? 0)}px, ${Math.round(point?.y ?? 0)}px) translate(${shift}, -50%)`;
      }
      if (options.caption && frame.caption !== caption) {
        caption = frame.caption;
        options.caption.textContent = caption;
      }
    },
  };
}
