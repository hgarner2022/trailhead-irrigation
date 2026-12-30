import "server-only"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { jevMode } from "@/lib/flags"
import { reportError } from "@/lib/sentry/report"
import { JEV_MODEL } from "./limits"
import type { OpenTime } from "./options"

// The log of what Jev would have chosen beside what our own rule chose (docs/JEV.md, "The log"). It is the only thing Jev's code writes besides its money counter, it is written in
// `shadow` and in `on`, and a failure to write it never changes an answer.

export interface Suggested {
  question: "time" | "day"
  visitId?: string
  propertyId?: string
  serviceKey?: string
  town?: string
  /** the model gave a usable answer */
  answered: boolean
  /** our rule's own choice, when the run read it */
  rule: OpenTime | null
  /** Jev's choice after every check; null when it had none or left the rule's */
  jev: OpenTime | null
}

export const sameTime = (a: Pick<OpenTime, "day" | "start" | "personId">, b: Pick<OpenTime, "day" | "start" | "personId">): boolean => a.day === b.day && a.start === b.start && a.personId === b.personId

/** One row per suggestion, all sharing the run. `started` is `Date.now()` from before the model was asked. */
export async function logSuggestions(ctx: { db: Database; organizationId: string }, started: number, suggestions: Suggested[]): Promise<void> {
  const mode = jevMode()
  if (mode === "off" || !suggestions.length) return
  const runId = crypto.randomUUID()
  const ms = Math.max(0, Date.now() - started)
  try {
    await ctx.db.insert(s.jevSuggestion).values(
      suggestions.map(({ rule, jev, ...row }) => {
        const other = jev && !(rule && sameTime(rule, jev)) ? jev : null
        return {
          organizationId: ctx.organizationId,
          runId,
          mode,
          model: JEV_MODEL,
          question: row.question,
          visitId: row.visitId ?? null,
          propertyId: row.propertyId ?? null,
          serviceKey: row.serviceKey ?? null,
          town: row.town ?? null,
          answered: row.answered,
          ruleDay: rule?.day ?? null,
          ruleStart: rule?.start ?? null,
          rulePersonId: rule?.personId ?? null,
          ruleAdded: rule ? Math.round(rule.added) : null,
          jevDay: other?.day ?? null,
          jevStart: other?.start ?? null,
          jevPersonId: other?.personId ?? null,
          jevAdded: other ? Math.round(other.added) : null,
          ms,
        }
      }),
    )
  } catch (error) {
    reportError(new Error(`jev log: ${error instanceof Error ? error.name : "failed"}`), "jev")
  }
}
