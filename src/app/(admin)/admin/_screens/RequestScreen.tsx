"use client"

import { useRouter } from "next/navigation"
import { useToast } from "@/components/blocks/Toast"
import type { TimelineLine } from "@/lib/events/timeline"
import { jobUrl } from "@/lib/admin/links"
import { reasonKey } from "@/lib/admin/requests-quotes"
import { archiveRequest, createJobFromRequest, markRequestSeen, startQuote } from "../(shell)/requests-quotes-actions"
import { RequestPage } from "./design/requests/RequestPage"
import { matchOf, type KnownCustomer, type RequestData } from "./design/requests/request-model"

// The live Request page: the reviewed page over one request. Opening a New request marks it seen once; Send a quote adds the person to Customers and makes the Draft quote, then takes Ryan to it; Create job,
// offered only when the request's service has a set price (`canCreateJob`, the API's reading), adds the person and makes one job with no day, then takes Ryan to the job's page; Archive asks why.
// A result is the toast (the shell holds it across the move to the quote or the job). Nothing here is sent to the person.
export function RequestScreen({ request, known, timeline, now, canCreateJob = false }: { request: RequestData; known: KnownCustomer[]; timeline: TimelineLine[]; now: string; canCreateJob?: boolean }) {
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
      canCreateJob={canCreateJob}
      onCreateJob={async (_r, o) => {
        if (o.mode === "job") {
          const made = await createJobFromRequest(request.id)
          return made.ok ? { id: made.data.jobId, customerId: made.data.customerId } : { ok: false as const, message: made.message }
        }
        const out = await startQuote(request.id)
        return out.ok ? { id: out.data.id, customerId: out.data.customerId } : { ok: false as const, message: out.message }
      }}
      onJobCreated={(id, message, mode) => {
        router.push(mode === "job" ? jobUrl(id) : `/admin/quotes/${encodeURIComponent(id)}?new=1`)
        toast(message)
      }}
      onArchive={async (_r, reason) => {
        const out = await archiveRequest(request.id, reasonKey(reason) as never)
        return out.ok ? undefined : { ok: false as const, message: out.message }
      }}
    />
  )
}
