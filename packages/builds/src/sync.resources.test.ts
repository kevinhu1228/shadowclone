import { expect, test } from "bun:test";
import { cp, mkdtemp, realpath } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { seedSkillsDirectory } from "@shadowclone/core";
import { renderBuildSkillSync, syncBuildSkills } from "./sync";
import { addedLine, installedBuild } from "./syncFixtures";

async function packageWithNewScript(): Promise<string> {
  const directory = await realpath(await mkdtemp(path.join(os.tmpdir(), "shadowclone-package-")));
  const otherSkill = path.join(directory, "scope-confirmed-changes/SKILL.md");

  await cp(await seedSkillsDirectory(), directory, { recursive: true });
  await Bun.write(path.join(directory, "verify-and-review/scripts/check.mjs"), "export {};\n");
  await Bun.write(otherSkill, (await Bun.file(otherSkill).text()) + addedLine);

  return directory;
}

test("a script copy that shadowclone did not write is kept and named, and other skills still update", async () => {
  const setup = await installedBuild({
    choices: { "verify-and-review": true, "scope-confirmed-changes": true },
  });
  const foreignScript = path.join(setup.home, ".claude/skills/verify-and-review/scripts/check.mjs");

  await Bun.write(foreignScript, "export const mine = true;\n");

  const synced = await syncBuildSkills({
    state: setup.state,
    packagedSkillsDirectory: await packageWithNewScript(),
  });

  expect(renderBuildSkillSync(synced)).toEqual([
    "Updated scope-confirmed-changes to the bundled version (3 copies).",
    `Kept your edited copy of verify-and-review at ${foreignScript}. Review it in shadowclone wizard.`,
  ]);
  expect(synced.updates.some((update) => update.filePath.includes("verify-and-review"))).toBeFalse();
  expect(await Bun.file(foreignScript).text()).toBe("export const mine = true;\n");
});
