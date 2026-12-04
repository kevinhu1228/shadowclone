import { cloneItems } from "../../cloneProtocol";
import { buildViewSchema } from "../../protocol";
import { request } from "../api";
import { equippedSkillCount } from "../equipped";
import { slot } from "../projectWidgets";
import { loadSummaries } from "./home";
import { projectNeeds } from "./needs";
import { overviewMarkup } from "./overviewView";

export async function renderOverview(): Promise<void> {
  document.title = "Overview · shadowclone";
  slot("nav-overview").setAttribute("aria-current", "page");
  const [view, projects, clones] = await Promise.all([
    request({ path: "/api/build?scope=global", schema: buildViewSchema }),
    loadSummaries(),
    request({ path: "/api/clones", schema: cloneItems }).catch(() => ({ items: [] })),
  ]);
  const needs = projects.summaries.flatMap((summary) =>
    projectNeeds({ summary, openQuestions: projects.questions.get(summary.projectId) ?? 0 }),
  );
  const container = slot("overview");
  container.hidden = false;
  container.innerHTML = overviewMarkup({
    skills: equippedSkillCount(view),
    projects: projects.summaries.length,
    needs: needs.length,
    cloneUpdates: clones.items.length,
  });
}
