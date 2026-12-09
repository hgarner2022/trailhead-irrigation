"use client"

import { useRouter } from "next/navigation"
import { useToast } from "@/components/blocks/Toast"
import type { TimelineLine } from "@/lib/events/timeline"
import { reasonKey } from "@/lib/admin/requests-quotes"
import { archiveRequest, markRequestSeen, startQuote } from "../(shell)/requests-quotes-actions"
import { RequestPage } from "./design/requests/RequestPage"
import { matchOf, type KnownCustomer, type RequestData } from "./design/requests/request-model"

// The live Request page: the reviewed page over one request. Opening a New request marks it seen once; Send a quote adds the person to Customers and makes the Draft quote, then takes Ryan to it; Archive asks why.
// A result is the toast (the shell holds it across the move to the quote). Nothing here is sent to the person.
export function RequestScreen({ request, known, timeline, now }: { request: RequestData; known: KnownCustomer[]; timeline: TimelineLine[]; now: string }) {
  const router = useRouter()
  const toast = useToast()
  return (
    <RequestPage
      request={request}
      now={now}
      live
      match={matchOf(request, known)}
      timeline={timeline}
      jobStage={{ status: "needs-a-day", label: "Unscheduled" }}
      quoteStage={{ status: "quote-draft", label: "Draft" }}
      onSeen={() => void markRequestSeen(request.id)}
      onCreateJob={async () => {
        const out = await startQuote(request.id)
        return out.ok ? { id: out.data.id, customerId: out.data.customerId } : { ok: false as const, message: out.message }
      }}
      onJobCreated={(id, message) => {
        router.push(`/admin/quotes/${encodeURIComponent(id)}?new=1`)
        toast(message)
      }}
      onArchive={async (_r, reason) => {
        const out = await archiveRequest(request.id, reasonKey(reason) as never)
        return out.ok ? undefined : { ok: false as const, message: out.message }
      }}
    />
  )
}
