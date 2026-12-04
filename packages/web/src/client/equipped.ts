import type { BuildInput } from "@shadowclone/environment/browser";
import type { BrowserItem, BuildView } from "../protocol";

type Selection = {
  readonly input: BuildInput;
  readonly locked: BuildView["locked"];
  readonly inherited: BuildView["inherited"];
};

export function isEquipped(options: Selection & { readonly item: BrowserItem }): boolean {
  const { item } = options;
  const locked = options.locked[item.id];
  if (locked !== undefined) return locked;
  const configured = options.input.choices[item.id];
  if (configured !== undefined) return configured;
  if (item.id.startsWith("custom:") && options.input.custom.some((skill) => item.id === `custom:${skill.name}`)) return true;
  return options.inherited[item.id] === true;
}

export function equippedSkillCount(options: Selection & { readonly items: readonly BrowserItem[] }): number {
  return options.items.filter((item) => item.owner !== "provider" && !item.alwaysOn && isEquipped({ ...options, item })).length;
}
