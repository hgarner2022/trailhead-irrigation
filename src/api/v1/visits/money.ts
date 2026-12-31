import "server-only"
import { and, eq, ne } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { ensureChecklist } from "@/lib/checklist/server/ensure"
import { visitName } from "@/lib/events/names"
import { dropQueuedCharges } from "@/lib/pass/server/charge-visit"
import { whoOf } from "@/lib/events/record"
import { openInvoiceOf } from "../invoices/queries"
import { cancelOpenBill } from "../invoices/cancel"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { Day, Id, today } from "../shared"
import { recordChange } from "../passes/queries"
import { loadJobCredit } from "@/lib/money/credit"
import { emitEvent } from "../webhooks/deliver"
import { loadVisit, visitOut } from "./queries"
import { VisitOut } from "./schemas"

export const visitsMarkClosed = defineHandler({
  name: "visits.markClosed",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "POST",
  path: "/visits/{id}/close",
  scope: "collect",
  summary: "Mark a visit done, and nothing else: no charge, no payment row, no invoice, no message. How it is paid is a separate step, started by its own button: `payments.chargeCard` (the card on file), `payments.record` (check, Venmo or cash), `invoices.send` (a pay link), or nothing yet (it reads Unpaid). `undo: true` reverses a done visit that has not been paid for (no payment of its own, no share of a payment on the job, nothing still going through), and cancels the job's open unpaid invoice with it when the invoice is for that visit (its card form on Stripe is closed); once a payment went through or is still going through (a declined card does not count) it is refused and the office refunds from the job.",
  input: z.object({ id: Id, completedOn: Day.optional().describe("Defaults to today."), undo: z.boolean().optional() }),
  output: VisitOut,
  async run(ctx, input) {
    const { visit } = await loadVisit(ctx, input.id)
    if (input.undo) {
      if (visit.status !== "completed") throw new ApiError("unprocessable", "This visit is not marked complete")
      // Nothing is ever deleted: once this visit's money has moved, or may still be moving, the office refunds it from the job and the visit stays Done. A declined card moved nothing.
      // Its money is its own rows, its share of what was paid on the job as a whole (`loadJobCredit`), and any charge on the job still going through. Money for another visit is that visit's.
      const rows = await ctx.db.select({ visitId: s.charge.visitId, status: s.charge.status }).from(s.charge).where(and(eq(s.charge.organizationId, ctx.organizationId), eq(s.charge.jobId, visit.jobId), ne(s.charge.status, "failed")))
      const paid = rows.some((r) => r.visitId === visit.id || (!r.visitId && r.status === "pending")) || (await loadJobCredit(ctx.db, ctx.organizationId, [visit.jobId])).has(visit.id)
      if (paid) throw new ApiError("unprocessable", "A payment was recorded. Refund it from the job first.")
      // A invoice sent after Done is for a visit that is done: undoing the Done takes the unpaid invoice back (it stays on record, cancelled, and its card form is closed).
      // Only the invoice for this visit: one whose lines name other visits stays out (one naming no visit is for the job as a whole).
      const open = await openInvoiceOf(ctx.db, ctx.organizationId, visit.jobId)
      const named = open?.lines.flatMap((l) => (l.visitId ? [l.visitId] : [])) ?? []
      if (open && (named.length === 0 || named.includes(visit.id))) await cancelOpenBill(ctx, open)
      // The retry a declined card queued is dropped with the Done.
      await dropQueuedCharges(ctx.db, visit.id, "marked complete was undone", ctx.now)
      await ctx.db.update(s.visit).set({ status: "scheduled", completedOn: null }).where(eq(s.visit.id, visit.id))
      await recordChange(ctx, { customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, kind: "done-undone", detail: { name: visitName(visit.kind) } })
      return visitOut(ctx, await loadVisit(ctx, visit.id))
    }
    if (visit.status === "completed") return visitOut(ctx, await loadVisit(ctx, visit.id))
    if (!(["scheduled", "not-closed"] as string[]).includes(visit.status)) throw new ApiError("unprocessable", `A ${visit.status} visit cannot be closed`)
    const day = input.completedOn ?? today(ctx)
    if (day > today(ctx)) throw new ApiError("unprocessable", "Completed on can't be in the future.")
    await ctx.db.update(s.visit).set({ status: "completed", completedOn: day }).where(eq(s.visit.id, visit.id))
    // a completed visit always has its own copy of the checklist, made as the service has it now (a no-op when it already has one)
    await ensureChecklist(ctx.db, ctx.organizationId, visit.id)
    await emitEvent(ctx.db, ctx.organizationId, "visit.done", { visitId: visit.id, completedOn: day }, {
      about: "visit", aboutId: visit.id, customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, who: whoOf(ctx), at: ctx.now,
      detail: { name: visitName(visit.kind), completedOn: day },
    })
    return visitOut(ctx, await loadVisit(ctx, visit.id))
  },
})
