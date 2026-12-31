import "server-only"
import { and, eq, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { atomically } from "@/db/atomic"
import { quoteStays } from "@/lib/quotes/delete-rules"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { byPrincipal, Id, idInput } from "../shared"
import { loadQuote } from "./queries"

// Delete quote (Hannah, Dec 31 2026): only a quote the customer never received. Its request, if it came from one, goes back to being a request
// (nothing of what the person asked is lost); an archived one stays archived. The Settings change log keeps one line.

export const quotesDelete = defineHandler({
  name: "quotes.delete",
  tech: "deny",
  method: "DELETE",
  path: "/quotes/{id}",
  scope: "write",
  summary: "Delete a quote that was never sent and stands for no job: a Draft, or an archived Draft. A request it came from goes back to the Requests list. A sent quote, one with a job and a revision are refused. The Settings change log keeps one line. Cannot be undone.",
  input: z.object({ id: Id }),
  output: z.object({ id: idInput.shape.id, deleted: z.literal(true) }),
  async run(ctx, { id }) {
    const org = ctx.organizationId
    const quote = await loadQuote(ctx, id)
    const stays = quoteStays({ sentOn: quote.sentOn, jobId: quote.jobId, replaces: quote.replacesQuoteId })
    if (stays) throw new ApiError("conflict", `${stays}, so this quote stays. Archive it instead.`)
    await atomically(ctx.db, (d) => [
      d.insert(s.settingsChange).values({ organizationId: org, byEmail: byPrincipal(ctx), field: `Quote ${quote.number}`, fromValue: "Quote", toValue: "Deleted", at: ctx.now }),
      d.delete(s.event).where(and(eq(s.event.organizationId, org), eq(s.event.about, "quote"), eq(s.event.aboutId, quote.id))),
      d.update(s.request).set({ becameQuoteId: null, updatedAt: ctx.now }).where(and(eq(s.request.organizationId, org), eq(s.request.becameQuoteId, quote.id))),
      d.delete(s.quote).where(and(eq(s.quote.organizationId, org), eq(s.quote.id, quote.id), isNull(s.quote.sentOn), isNull(s.quote.jobId))),
    ])
    return { id: quote.id, deleted: true as const }
  },
})
