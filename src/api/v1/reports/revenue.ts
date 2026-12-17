import "server-only"
import { and, eq, isNotNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { PAY_METHODS, revenueFacts } from "@/lib/reports/revenue-facts"
import { defineHandler } from "../../core/handler"
import { Day } from "../shared"

// The Revenue report's read (docs/DESIGN.md "Reports"). An admin's: a tech's own payments would be a part of the picture read as the whole.
// Two reads, both held to the organization, and one pass over each in `revenueFacts`, the reader the admin data's month totals use too.

export const reportsRevenue = defineHandler({
  name: "reports.revenue",
  tech: "deny",
  method: "GET",
  path: "/reports/revenue",
  scope: "read",
  summary:
    "Money that came in, for the Revenue report. `payments` are the organization's own succeeded payments, oldest first, each on the Mountain day it was paid, a refund as a negative amount on the day it went back, with how it was paid. `jobber` is Jobber's history: its paid invoices added up by the month each was issued (\"2025-11\"), which has no day and no way it was paid. `appStart` is the day of the first payment of the organization's own, null while there is none. The two kinds are never added together here.",
  input: z.object({}),
  output: z.object({
    payments: z.array(z.object({ paidOn: Day, amount: z.number().int().describe("Whole dollars; negative for a refund."), method: z.enum(PAY_METHODS) })),
    jobber: z.record(z.string(), z.number()),
    appStart: Day.nullable(),
  }),
  async run(ctx) {
    const org = ctx.organizationId
    const [paymentRows, mirrorInvoices] = await Promise.all([
      ctx.db.select({ amount: s.charge.amount, method: s.charge.method, status: s.charge.status, paidOn: s.charge.paidOn, createdAt: s.charge.createdAt }).from(s.charge).where(and(eq(s.charge.organizationId, org), eq(s.charge.status, "succeeded"))),
      ctx.db.select({ status: s.jobberInvoice.status, total: s.jobberInvoice.total, issuedAt: s.jobberInvoice.issuedAt }).from(s.jobberInvoice).where(and(eq(s.jobberInvoice.organizationId, org), eq(s.jobberInvoice.status, "paid"), isNotNull(s.jobberInvoice.issuedAt))),
    ])
    return revenueFacts({ paymentRows, mirrorInvoices })
  },
})
