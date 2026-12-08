import type { AdminData } from "@/lib/admin/types"
import type { ProtoState } from "../schedule-prototype-model"
import { adminDataOf, nowOn, type MoneyOf } from "../schedule-admin-data"
import { rowOf } from "./jobs-data"
import { WALK_PEOPLE, WALK_SCHEDULE_TODAY } from "./visits-data"
import { worldAttention } from "../../field/world-attention"

// Home on the Schedule's world (docs/plans/2026-11-25-scheduler-holistic-audit.md, rows 3 and 34): today's stops on Home are the Schedule's Wednesday and a move there shows here.

/** 10:20 am Mountain on the Schedule's today. */
export const HOME_NOW = nowOn(WALK_SCHEDULE_TODAY)

/** The Jobs row's price, and a payment for a job the row says is paid. */
export const walkMoney: MoneyOf = (id) => {
  const row = rowOf(id)
  if (!row) return { price: 0 }
  return { price: row.total, ...(row.billingState === "paid" ? { payment: { id: `pay-${id}`, jobId: id, visitId: id, amount: row.total, method: /check/i.test(row.billing) ? "check" : "card", status: "succeeded", paidOn: WALK_SCHEDULE_TODAY } } : {}) }
}

/** The Needs action rows of the one sample world: the same ones the team app's Home lists. */
const homeAttention = () => { const w = worldAttention(WALK_SCHEDULE_TODAY); return [...w.late, ...w.unsent, ...w.snapshot] }

/**
 * The rows, pointed at the Schedule's own world: a visit the sample world calls `l1` is `job-l1` here (the id the Schedule, the Jobs list and the job page use), so a row's buttons open a record that exists, and a late visit that is
 * marked complete (on Home, on the Schedule or from its job page) leaves the list.
 */
const rowsOf = (state: Pick<ProtoState, "visits">): ReturnType<typeof homeAttention> =>
  homeAttention().flatMap((a) => {
    const id = a.visitId && state.visits.some((v) => v.id === `job-${a.visitId}`) ? `job-${a.visitId}` : a.visitId
    if (a.kind === "not-closed" && state.visits.find((v) => v.id === id)?.done) return []
    return [id === a.visitId ? a : { ...a, visitId: id }]
  })

export const homeData = (state: Pick<ProtoState, "visits" | "meta">): AdminData => adminDataOf(state, WALK_PEOPLE, walkMoney, rowsOf(state))
