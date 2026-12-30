import "server-only"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { loadTaxRule } from "@/lib/money/tax-rule"
import { workFacts } from "@/lib/reports/work-facts"
import { defineHandler } from "../../core/handler"
import { Day } from "../shared"

// The Products and services report's read (docs/DESIGN.md "Reports"). An admin's: a tech's own visits would be a part of the picture read as
// the whole. Two reads, both held to the organization (the complete visits with their service, town and job; the lines of those visits), and
// one pass over each in `workFacts`, which prices a visit by the rule `VisitOut.amount` reads.

export const reportsProductsAndServices = defineHandler({
  name: "reports.productsAndServices",
  tech: "deny",
  method: "GET",
  path: "/reports/products-and-services",
  scope: "read",
  summary:
    "Work done, for the Products and services report. `visits` are the organization's complete visits, oldest first, each on the Mountain day it was complete, with its service by the line name (\"Repair\", \"Spring turn-on\", \"Fall blowout\"; the zone bands of a service are one service), the property's town, whether its job is a Season Pass, and its amount: the visit's own non-canceled lines with their sales tax, the same figure a visit's `amount` is, whether it was paid or not. `firstDay` is the day of the first complete visit, null while there is none. Money that came in is `reports.revenue`; the two are never added together.",
  input: z.object({}),
  output: z.object({
    visits: z.array(z.object({ id: z.string(), day: Day, service: z.string(), town: z.string(), amount: z.number().int().describe("Whole dollars."), pass: z.boolean() })),
    firstDay: Day.nullable(),
  }),
  async run(ctx) {
    const org = ctx.organizationId
    const done = and(eq(s.visit.organizationId, org), eq(s.visit.status, "completed"))
    const [visits, lines, rule] = await Promise.all([
      ctx.db
        .select({ id: s.visit.id, kind: s.visit.kind, completedOn: s.visit.completedOn, scheduledOn: s.visit.scheduledOn, town: s.property.town, season: s.job.season })
        .from(s.visit)
        .innerJoin(s.job, eq(s.job.id, s.visit.jobId))
        .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
        .where(done),
      ctx.db
        .select({ visitId: s.lineItem.visitId, quantity: s.lineItem.quantity, unitPrice: s.lineItem.unitPrice, taxable: s.lineItem.taxable, cancelledAt: s.lineItem.cancelledAt, serviceName: s.service.name })
        .from(s.lineItem)
        .innerJoin(s.visit, eq(s.visit.id, s.lineItem.visitId))
        .leftJoin(s.service, eq(s.service.id, s.lineItem.serviceId))
        .where(and(eq(s.lineItem.organizationId, org), done)),
      loadTaxRule(ctx.db, org),
    ])
    return workFacts({ visits, lines, rule })
  },
})
