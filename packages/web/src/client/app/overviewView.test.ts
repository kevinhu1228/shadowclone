import { expect, test } from "bun:test";
import { currentRoute } from "./route";
import { overviewMarkup, overviewParts } from "./overviewView";

test("the overview gives each part its count and its page", () => {
  const parts = overviewParts({ skills: 12, projects: 3, needs: 2, cloneUpdates: 1 });
  expect(parts.map((part) => [part.name, part.fact, part.href])).toEqual([
    ["What they know", "12 skills in every agent", "/"],
    ["What they work on", "3 projects, 2 need you", "/projects"],
    ["Where they run", "1 clone update needs you", "/projects?settings=clones"],
  ]);
});

test("the overview says when a part has nothing yet", () => {
  const facts = overviewParts({ skills: 0, projects: 0, needs: 0, cloneUpdates: 0 }).map((part) => part.fact);
  expect(facts).toEqual(["No skills equipped yet", "No projects yet", "No clone needs you"]);
});

test("the overview uses the singular for one of each", () => {
  const facts = overviewParts({ skills: 1, projects: 1, needs: 1, cloneUpdates: 2 }).map((part) => part.fact);
  expect(facts).toEqual(["1 skill in every agent", "1 project, 1 needs you", "2 clone updates need you"]);
});

test("the overview markup links each card in order", () => {
  const markup = overviewMarkup({ skills: 4, projects: 0, needs: 0, cloneUpdates: 0 });
  const links = [...markup.matchAll(/<a class="project-card part-card" href="([^"]+)">/g)].map((match) => match[1]);
  expect(links).toEqual(["/", "/projects", "/projects?settings=clones"]);
});

test("the overview path opens the overview and the projects path still opens the project list", () => {
  expect(currentRoute({ pathname: "/overview", search: "" })).toEqual({ kind: "overview" });
  expect(currentRoute({ pathname: "/projects", search: "" })).toEqual({ kind: "home" });
  expect(currentRoute({ pathname: "/projects", search: "?settings=clones" })).toEqual({ kind: "settings", section: "clones" });
});
