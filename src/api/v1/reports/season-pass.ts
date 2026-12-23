import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import { and, asc, eq, gte, inArray } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { loadTaxRule } from "@/lib/money/tax-rule"
import { currentSeason } from "@/lib/pass/facts"
import { seasonPassFacts } from "@/lib/reports/season-pass-facts"
import { defineHandler } from "../../core/handler"
import { Day, today } from "../shared"

// The Season Pass report's read (docs/DESIGN.md "Reports"). An admin's. The pass jobs of last season and later, held to the organization, then
// their visits, lines and payment rows in one read each, and one pass in `seasonPassFacts`, which reads the status from `passStatus` and the
// money from `jobTotal` and `paidTotal`, the readers the Jobs list and the job page use.

const Pass = z.object({
  id: z.string().describe("The pass's job."),
  number: z.string(),
  season: z.number().int(),
  customer: z.object({ name: z.string(), street: z.string(), town: z.string() }),
  soldOn: Day,
  canceledOn: Day.optional(),
  cardFailed: z.boolean().optional().describe("A complete visit of the pass reads Failed."),
  expired: z.boolean().optional().describe("Its season's year is over."),
  visitsDone: z.number().int(),
  visitsTotal: z.number().int().describe("Its visits, canceled and skipped ones left out."),
  committed: z.number().int().describe("Whole dollars: the pass's non-canceled lines with their sales tax, the job's total."),
  collected: z.number().int().describe("Whole dollars: its succeeded payments, refunds counting against."),
  from: z.enum(["new", "carried-on"]),
  next: z.enum(["carried-on", "waiting", "canceled"]).optional().describe("Where a pass of a season before this one went. Absent for this season's passes, and for one that is finished and has not carried on yet."),
})

export const reportsSeasonPass = defineHandler({
  name: "reports.seasonPass",
  tech: "deny",
  method: "GET",
  path: "/reports/season-pass",
  scope: "read",
  summary:
    "Season Passes of this season and last, for the Season Pass report. `season` is this season (it rolls on November 1). Each pass is its job: the number, the customer's name, street and town, the day it was sold, whether it was canceled, whether a complete visit's card failed, how many of its visits are complete, what it is committed for (the job's total) and what was collected (its payments, refunds counting against). `from` says whether it carried on from a pass of an earlier season (`renews_job_id`) or is new; `next` says where a pass of last season went: it carried on (a later pass names it), a visit of it is still ahead, or it was canceled. A pass that was never paid for (an unfinished checkout) is not here.",
  input: z.object({}),
  output: z.object({ season: z.number().int(), passes: z.array(Pass) }),
  async run(ctx) {
    const org = ctx.organizationId
    const day = today(ctx)
    const season = currentSeason(day, await loadSeasonTiming(org, { database: () => ctx.db }))
    const jobs = await ctx.db
      .select({
        id: s.job.id, customerId: s.job.customerId, season: s.job.season, passNumber: s.job.passNumber, renewsJobId: s.job.renewsJobId, soldOn: s.job.soldOn, cancelledAt: s.job.cancelledAt,
        firstName: s.customer.firstName, lastName: s.customer.lastName, cardFailedAt: s.customer.cardFailedAt, address: s.property.address, town: s.property.town,
      })
      .from(s.job)
      .innerJoin(s.customer, eq(s.customer.id, s.job.customerId))
      .innerJoin(s.property, eq(s.property.id, s.job.propertyId))
      .where(and(eq(s.job.organizationId, org), gte(s.job.season, season - 1)))
    const ids = jobs.map((j) => j.id)
    if (ids.length === 0) return { season, passes: [] }
    const [visits, lines, payments, rule] = await Promise.all([
      ctx.db.select({ id: s.visit.id, jobId: s.visit.jobId, status: s.visit.status, completedOn: s.visit.completedOn }).from(s.visit).where(and(eq(s.visit.organizationId, org), inArray(s.visit.jobId, ids))),
      ctx.db.select({ jobId: s.lineItem.jobId, visitId: s.lineItem.visitId, quantity: s.lineItem.quantity, unitPrice: s.lineItem.unitPrice, taxable: s.lineItem.taxable, cancelledAt: s.lineItem.cancelledAt }).from(s.lineItem).where(and(eq(s.lineItem.organizationId, org), inArray(s.lineItem.jobId, ids))),
      ctx.db.select({ id: s.charge.id, jobId: s.charge.jobId, visitId: s.charge.visitId, amount: s.charge.amount, method: s.charge.method, status: s.charge.status, refundsPaymentId: s.charge.refundsPaymentId }).from(s.charge).where(and(eq(s.charge.organizationId, org), inArray(s.charge.jobId, ids))).orderBy(asc(s.charge.createdAt), asc(s.charge.id)),
      loadTaxRule(ctx.db, org),
    ])
    return seasonPassFacts({ season, today: day, jobs, visits, lines, payments, rule })
  },
})
