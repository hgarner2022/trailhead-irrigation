import "server-only"
import { and, eq, isNotNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { QUOTE_OUTCOMES, REQUEST_OUTCOMES, quoteFacts } from "@/lib/reports/quote-facts"
import { defineHandler } from "../../core/handler"
import { Day } from "../shared"

// The Quotes report's read (docs/DESIGN.md "Reports"). An admin's: a tech sees only the quotes they made and no request. Two reads, both held
// to the organization, and one pass over each in `quoteFacts`, which reads every state by `quoteStateOf`, the rule the Quotes list reads.

export const reportsQuotes = defineHandler({
  name: "reports.quotes",
  tech: "deny",
  method: "GET",
  path: "/reports/quotes",
  scope: "read",
  summary:
    "Requests and quotes, for the Quotes report. `quotes` are the organization's SENT quotes, oldest first, each on the Mountain day it was sent, at the total fixed when it was sent, with its outcome: approved or declined (and the day it was decided), waiting, or archived (the office archived a sent quote that had no answer). A Draft is not here; a Replaced quote is not here either, since its revision is its own quote and is counted when that one is sent. `requests` are every request, oldest first, on the Mountain day it came in, by what it became: a quote, a job, archived, or `new` while it is still on the Requests list (seen or not). `firstDay` is the first day of either, null while there is none.",
  input: z.object({}),
  output: z.object({
    quotes: z.array(z.object({ number: z.string(), total: z.number().int().describe("Whole dollars, as sent."), sentOn: Day, outcome: z.enum(QUOTE_OUTCOMES), decidedOn: Day.nullable().optional() })),
    requests: z.array(z.object({ id: z.string(), receivedOn: Day, outcome: z.enum(REQUEST_OUTCOMES) })),
    firstDay: Day.nullable(),
  }),
  async run(ctx) {
    const org = ctx.organizationId
    const [quotes, requests] = await Promise.all([
      ctx.db
        .select({ number: s.quote.number, total: s.quote.total, sentOn: s.quote.sentOn, decidedOn: s.quote.decidedOn, outcome: s.quote.outcome, replacedByQuoteId: s.quote.replacedByQuoteId, archivedAt: s.quote.archivedAt })
        .from(s.quote)
        .where(and(eq(s.quote.organizationId, org), isNotNull(s.quote.sentOn))),
      ctx.db.select({ id: s.request.id, receivedAt: s.request.receivedAt, seenAt: s.request.seenAt, archivedAt: s.request.archivedAt, becameJobId: s.request.becameJobId, becameQuoteId: s.request.becameQuoteId }).from(s.request).where(eq(s.request.organizationId, org)),
    ])
    return quoteFacts({ quotes, requests })
  },
})
