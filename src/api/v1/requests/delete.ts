import "server-only"
import { and, eq, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { atomically } from "@/db/atomic"
import { removeStoredFile } from "@/lib/photos/store"
import { requestStays } from "@/lib/quotes/delete-rules"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { byPrincipal, idInput } from "../shared"
import { loadRequest } from "./queries"

// Delete request (Hannah, Dec 31 2026): a request is a message from someone who is not a customer, so one that became nothing (spam, a test) may
// be deleted with its photos and its story. One that became a quote or a job stays. The Settings change log keeps one line.

export const requestsDelete = defineHandler({
  name: "requests.delete",
  tech: "deny",
  method: "DELETE",
  path: "/requests/{id}",
  scope: "write",
  summary: "Delete a request that became neither a quote nor a job, with its photos and its story; the Settings change log keeps one line. Refused for a request that became work (archive it instead). Cannot be undone.",
  input: idInput,
  output: z.object({ id: idInput.shape.id, deleted: z.literal(true) }),
  async run(ctx, { id }) {
    const org = ctx.organizationId
    const row = await loadRequest(ctx, id)
    const quoted = await ctx.db.select({ id: s.quote.id }).from(s.quote).where(and(eq(s.quote.organizationId, org), eq(s.quote.requestId, id))).limit(1)
    const stays = requestStays({ becameQuote: row.becameQuoteId ?? quoted[0], becameJob: row.becameJobId })
    if (stays) throw new ApiError("conflict", `${stays}, so this request stays. Archive it instead.`)
    const photos = await ctx.db.select({ key: s.requestPhoto.blobKey }).from(s.requestPhoto).where(and(eq(s.requestPhoto.organizationId, org), eq(s.requestPhoto.requestId, id)))
    const name = [row.firstName, row.lastName].filter(Boolean).join(" ")
    await atomically(ctx.db, (d) => [
      d.insert(s.settingsChange).values({ organizationId: org, byEmail: byPrincipal(ctx), field: `${name} request`, fromValue: "Request", toValue: "Deleted", at: ctx.now }),
      d.delete(s.event).where(and(eq(s.event.organizationId, org), eq(s.event.about, "request"), eq(s.event.aboutId, id))),
      d.update(s.adminAlert).set({ resolvedAt: ctx.now }).where(and(eq(s.adminAlert.organizationId, org), eq(s.adminAlert.kind, "quote-request"), eq(s.adminAlert.key, id), isNull(s.adminAlert.resolvedAt))),
      d.delete(s.requestPhoto).where(and(eq(s.requestPhoto.organizationId, org), eq(s.requestPhoto.requestId, id))),
      d.delete(s.request).where(and(eq(s.request.organizationId, org), eq(s.request.id, id), isNull(s.request.becameQuoteId), isNull(s.request.becameJobId))),
    ])
    // the files go after the rows: a file left behind is read by nothing, a row without its file would be a broken picture
    for (const photo of photos) await removeStoredFile(photo.key)
    return { id, deleted: true as const }
  },
})
