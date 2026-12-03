import { realpathSync } from "node:fs";
import path from "node:path";
import type { Engine } from "./browser";
import { withWorkspace, type Store } from "./database";
import { digest } from "./digest";
import { newKey } from "./memberKey";
import { notifyLead } from "./members";

const invitationMilliseconds = 300_000;

export type LeadSeat =
  | { readonly kind: "seated"; readonly invitation: string }
  | { readonly kind: "member"; readonly role: string; readonly sameProject: boolean }
  | { readonly kind: "held" };

export function takeLeadSeat(
  options: Store & {
    readonly projectId: string;
    readonly cwd: string;
    readonly liveId: string;
    readonly started: string;
    readonly engine: Exclude<Engine, "mcp">;
    readonly liveSessions: ReadonlySet<string>;
  },
): LeadSeat {
  return withWorkspace({
    ...options,
    id: options.projectId,
    run: (work) =>
      work.db
        .transaction((): LeadSeat => {
          const member = work.db
            .query<{ role: string; projectId: string }, [string]>("SELECT role,projectId FROM seats WHERE liveId=?")
            .get(options.liveId);
          if (member) return { kind: "member", role: member.role, sameProject: member.projectId === work.projectId };
          const lead = work.db
            .query<{ liveId: string | null }, [string]>("SELECT liveId FROM seats WHERE projectId=? AND role='lead'")
            .get(work.projectId);
          if (lead?.liveId && options.liveSessions.has(lead.liveId)) return { kind: "held" };
          const invitation = newKey();
          const folder = realpathSync(options.cwd);
          work.db
            .query(
              "UPDATE seats SET engine=?,liveId=?,started=?,generation=generation+1,state='invited',invitation=?,expires=?,member=NULL,nonce=NULL,terminal=NULL,notified=0,folder=? WHERE projectId=? AND role='lead'",
            )
            .run(
              options.engine,
              options.liveId,
              options.started,
              digest(invitation),
              Date.now() + invitationMilliseconds,
              folder,
              work.projectId,
            );
          const engineName = options.engine === "claude" ? "Claude Code" : "Codex";
          notifyLead({ work, author: "lead", text: `${engineName} took the lead seat in ${path.basename(folder)}.` });
          return { kind: "seated", invitation };
        })
        .immediate(),
  });
}
