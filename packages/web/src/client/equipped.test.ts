import { expect, test } from "bun:test";
import type { BrowserItem } from "../protocol";
import { equippedSkillCount } from "./equipped";

function item(options: { readonly id: string; readonly owner?: BrowserItem["owner"]; readonly alwaysOn?: boolean }): BrowserItem {
  return {
    id: options.id,
    name: options.id,
    title: options.id,
    description: "",
    text: "",
    kind: "skill",
    category: null,
    section: null,
    axis: null,
    alwaysOn: options.alwaysOn ?? false,
    owner: options.owner ?? "packaged",
  };
}

const input = { scope: "global" as const, choices: {}, edits: {}, custom: [] };

test("the count includes chosen, inherited, and locked skills, and excludes what the user cannot pick", () => {
  const count = equippedSkillCount({
    items: [
      item({ id: "chosen" }),
      item({ id: "inherited" }),
      item({ id: "locked-on" }),
      item({ id: "turned-off" }),
      item({ id: "provider", owner: "provider" }),
      item({ id: "always", alwaysOn: true }),
      item({ id: "custom:notes", owner: "user" }),
    ],
    input: { ...input, choices: { chosen: true, "turned-off": false, provider: true, always: true }, custom: [{ name: "notes", description: "Notes", body: "Take notes." }] },
    locked: { "locked-on": true },
    inherited: { inherited: true, "turned-off": true },
  });
  expect(count).toBe(4);
});

test("a lock wins over the choice of the user", () => {
  const count = equippedSkillCount({
    items: [item({ id: "managed" })],
    input: { ...input, choices: { managed: true } },
    locked: { managed: false },
    inherited: {},
  });
  expect(count).toBe(0);
});
