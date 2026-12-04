import { projectIndex, type Snapshot } from "@shadowclone/projects/browser";
import { request } from "../api";
import { liveNowMarkup } from "./liveNowView";

const refreshMilliseconds = 5000;

export function watchLiveNow(options: {
  readonly projectId: string;
  readonly folders: readonly string[];
  readonly snapshot: Snapshot;
}): void {
  const timer = setInterval(() => {
    const target = document.getElementById("live-now");
    if (!target) return clearInterval(timer);
    request({ path: "/api/projects", schema: projectIndex })
      .then((index) => {
        const markup = liveNowMarkup({ ...options, index });
        if (target.innerHTML !== markup) target.innerHTML = markup;
      })
      .catch(() => clearInterval(timer));
  }, refreshMilliseconds);
}
