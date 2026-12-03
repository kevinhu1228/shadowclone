import type { z } from "zod";
import type { contextActions } from "./browser";
import { changeFolder, openContext, readContext, saveContextEdit, summarizeContext } from "./context";
import type { Store } from "./database";
import { claimStep, projectBoard, releaseStep } from "./context/board";

type ContextAction = z.infer<(typeof contextActions)[number]>;

export function contextOwnerAction(options: Store & { readonly projectId: string; readonly action: ContextAction }) {
  const { action } = options;
  switch (action.operation) {
    case "context":
      return openContext(options);
    case "link":
    case "unlink":
      return { folders: changeFolder({ ...options, folder: action.folder, linked: action.operation === "link" }) };
    case "readFile":
      return { file: action.file, text: readContext({ ...options, file: action.file }) };
    case "writeFile":
      return saveContextEdit({ ...options, file: action.file, text: action.text, base: action.base });
    case "overview":
      return summarizeContext(options);
    case "board":
      return projectBoard(options);
    case "claimStep":
      return claimStep({ ...options, plan: action.plan, step: action.step, session: "The owner" });
    case "releaseStep":
      return releaseStep({ ...options, plan: action.plan, step: action.step });
  }
}
