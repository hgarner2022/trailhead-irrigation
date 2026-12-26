/**
 * The job panel's footer as a plan: which one button is the primary (the next step for this job), and which visit "Open visit"
 * opens. Pure; read from the job's facts, never typed. The rule, from the audit of Nov 18 2026 (docs/plans/2026-11-18-admin-ux-audit.md,
 * row 7): a job waiting on a quote adds a line; a job with a visit still ahead opens that visit; a job whose work is done and not yet
 * paid collects the payment (a button that opens How is this paid?: the card, check, Venmo, cash, an invoice); a job that is done and paid has no primary, only Open customer.
 * Collect is never the primary while a visit is still ahead, nor on an open job with no visit yet (made from an approved quote): that one leads with New visit.
 */
import type { Visit } from "@/lib/admin/types"
import type { JobFacts } from "./job-panel-model"
import { dayOfVisit } from "./visit-panel-model"

export type JobPrimary = "add-line" | "open-visit" | "collect" | "new-visit"

/** The visits of the job that still have to happen: not complete, not canceled, not skipped. */
export const aheadOf = (visits: readonly Visit[]): Visit[] => visits.filter((v) => v.status === "scheduled" || v.status === "unscheduled")

/** The next visit: the earliest with a day, else one still waiting for its day. */
export function nextVisitOf(visits: readonly Visit[]): Visit | undefined {
  const ahead = aheadOf(visits)
  const dated = ahead.filter((v) => dayOfVisit(v)).sort((a, b) => dayOfVisit(a)!.localeCompare(dayOfVisit(b)!))
  return dated[0] ?? ahead[0]
}

export interface JobFooterPlan {
  primary: JobPrimary | null
  /** the visit "Open visit" opens */
  nextVisitId?: string
}

/** What the footer leads with. `canAct` is a manager (a tech has no buttons). */
export function footerPlan(facts: Pick<JobFacts, "row" | "visits" | "bill" | "canEditLines" | "canRecord" | "canAddVisit">, canAct: boolean): JobFooterPlan {
  if (!canAct) return { primary: null }
  const next = nextVisitOf(facts.visits)
  const stage = facts.row.stage
  if (stage === "cancelled") return { primary: null }
  if ((stage === "needs-a-quote" || stage === "quoted") && facts.canEditLines) return { primary: "add-line" }
  if (next) return { primary: "open-visit", nextVisitId: next.id }
  // an open job with no visit ahead has had no work done (a job whose visits are all complete is Complete): its next step is a visit, and money taken early is Record the payment under More
  if (stage === "open" && facts.canAddVisit) return { primary: "new-visit" }
  // Send an invoice and Record the payment are choices inside How is this paid? (`CollectPayment`), so one button, Collect, opens them.
  // A refunded job asks for nothing: taking the money again is Record the payment under More.
  if (facts.row.money !== "refunded" && (facts.bill.canSend || facts.canRecord)) return { primary: "collect" }
  // a Done and paid job has nothing at all
  return { primary: null }
}

/**
 * One cancel on a job with one visit (the owner, Dec 26 2026): a one-off job (never a Season Pass) that may be canceled and whose only visit is
 * still ahead has ONE cancel action, "Cancel job", in place of the visit's "Cancel visit" beside the job's "Cancel job". It opens the visit's
 * cancel dialog (text the customer, or not) and cancels the whole job through `jobs.cancel`. A job with a return visit, and every Season Pass,
 * keeps both. Answers that one visit, else undefined.
 */
export function soleVisitOf(facts: Pick<JobFacts, "pass" | "visits" | "canCancel">): Visit | undefined {
  if (facts.pass || !facts.canCancel || facts.visits.length !== 1) return undefined
  return aheadOf(facts.visits)[0]
}

export type JobBarId = "add-line" | "open-visit" | "collect" | "new-visit" | "record" | "change-pass" | "card-link" | "resend" | "stripe" | "cancel-pass" | "cancel-job"

export interface JobBar {
  primary?: JobBarId
  secondary: JobBarId[]
  more: JobBarId[]
  destructive?: JobBarId
}

/**
 * The job panel's footer as one primary, up to two outlines, More and one destructive ghost (docs/plans/2026-11-18-admin-holistic-design.md,
 * section 7). The primary is `footerPlan`'s; Add a line and New visit are outlines when they are not the primary; Change the pass is the
 * outline of an active pass; Record the payment, New visit on a Done job, Send card link, Resend confirmation and Open in Stripe are under More; Cancel pass or Cancel job is the
 * ghost. A third outline spills into More. Pure; `passOpen` is an active pass seen by a manager.
 */
export function jobBar(
  facts: Pick<JobFacts, "row" | "bill" | "canEditLines" | "canRecord" | "canAddVisit" | "canCancel">,
  plan: JobFooterPlan,
  canAct: boolean,
  pass?: { cardLast4?: string; stripeUrl?: string },
  passOpen = false,
): JobBar {
  if (!canAct) return { secondary: [], more: [] }
  const primary = plan.primary
  const collectable = facts.bill.canSend || facts.canRecord
  // A Done job is finished and has no primary of its own: more work for the customer is New visit, one menu away.
  const done = facts.row.stage === "done"
  const quiet: JobBarId[] = [
    ...(facts.canEditLines && primary !== "add-line" ? (["add-line"] as JobBarId[]) : []),
    ...(facts.canAddVisit && !done && primary !== "new-visit" ? (["new-visit"] as JobBarId[]) : []),
    ...(passOpen ? (["change-pass"] as JobBarId[]) : []),
  ]
  const more: JobBarId[] = [
    ...quiet.slice(2),
    ...(collectable && primary !== "collect" ? (["record"] as JobBarId[]) : []),
    ...(facts.canAddVisit && done ? (["new-visit"] as JobBarId[]) : []),
    ...(passOpen ? (["card-link", "resend"] as JobBarId[]) : []),
    ...(passOpen && pass?.stripeUrl ? (["stripe"] as JobBarId[]) : []),
  ]
  return {
    ...(primary ? { primary } : {}),
    secondary: quiet.slice(0, 2),
    more,
    ...(passOpen ? { destructive: "cancel-pass" as const } : facts.canCancel ? { destructive: "cancel-job" as const } : {}),
  }
}
