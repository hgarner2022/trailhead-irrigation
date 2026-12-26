/**
 * Which buttons the visit panel's footer draws, by state (docs/plans/2026-11-18-admin-holistic-design.md, section 7): one primary, up to two
 * outlines, the More menu and one destructive ghost. Pure; read from the visit's facts and the plan `visitFooter` already makes
 * (Mark complete, Collect, Undo complete, Refund), never typed. A tech (`access` "collect") has the same bar as an admin (Dec 1 2026); `access` "none" has no footer.
 */
import type { VisitFacts } from "./visit-panel-model"
import { dayOfVisit } from "./visit-panel-model"
import type { VisitFooterPlan } from "./visit-collect-model"

export type BarId = "place" | "move" | "mark-done" | "not-done" | "edit" | "text" | "on-my-way" | "cancel" | "confirmed" | "collect" | "open-job" | "undo-done" | "refund"

export interface VisitBar {
  primary?: BarId
  secondary: BarId[]
  more: BarId[]
  destructive?: BarId
}

const EMPTY: VisitBar = { secondary: [], more: [] }

export function visitBar(facts: Pick<VisitFacts, "visit" | "states">, plan: VisitFooterPlan, access: "all" | "collect" | "none", today: string): VisitBar {
  const { visit, states } = facts
  if (access === "none" || states.work === "cancelled") return EMPTY
  // Dec 1 2026 (ROLES.md): a tech does every action an admin does, so "collect" reads as "all" here; only the schedule differs. The API still gates writes by scope (a tech has `read` and `collect`): giving a tech `write` limited to their own visits and customers is the open code change.
  const manager = true
  const day = dayOfVisit(visit)
  if (states.work === "scheduled") {
    // a tech sees only their own visits, so the one they open is theirs: Mark complete, and On my way on the day (owner decision, Nov 30 2026)
    if (!manager) return { ...EMPTY, primary: "mark-done", secondary: day === today ? ["on-my-way"] : [] }
    // a moved day the customer was asked to confirm (Waiting on customer) is cleared from More once they have said yes
    const confirmed: BarId[] = visit.waiting ? ["confirmed"] : []
    // On my way is offered on the day until it has been pressed: an Active visit leads with Mark complete and has no second On my way (the prototype's Active footer)
    // before its day the visit is moved first, and Mark complete is not offered at all (the owner, Dec 26 2026: the Schedule peek's rule, "today or earlier", on every screen and for a tech too)
    if (day && day > today) return { primary: "move", secondary: ["edit"], more: [...confirmed, "text"], destructive: "cancel" }
    return { primary: "mark-done", secondary: ["move", "not-done"], more: [...confirmed, "edit", "text", ...(day === today && !states.active ? (["on-my-way"] as BarId[]) : [])], destructive: "cancel" }
  }
  if (states.work === "needs-a-day" || states.work === "not-done") return manager ? { primary: "place", secondary: ["edit"], more: ["text"], destructive: "cancel" } : EMPTY
  if (states.work !== "done") return EMPTY
  const hasJob = Boolean(visit.jobId)
  const more: BarId[] = [...(plan.plan && plan.primary !== "collect" ? (["collect"] as BarId[]) : []), ...(manager ? (["text"] as BarId[]) : []), ...(plan.canUndo ? (["undo-done"] as BarId[]) : []), ...(plan.refund ? (["refund"] as BarId[]) : [])]
  if (plan.primary === "collect") return { primary: "collect", secondary: manager && hasJob ? ["open-job"] : [], more }
  return { primary: manager && hasJob ? "open-job" : undefined, secondary: [], more }
}

/** A tech's bar on a visit whose customer is not on one of their own visits: Send a text and On my way are left out, as the API would refuse them. */
export function withoutTextsForOthers(bar: VisitBar, notMine: boolean): VisitBar {
  if (!notMine) return bar
  const keep = (id: BarId) => id !== "text" && id !== "on-my-way"
  return { ...bar, secondary: bar.secondary.filter(keep), more: bar.more.filter(keep) }
}
