"use client"

import { useRouter } from "next/navigation"
import { RequestsList } from "./design/requests/RequestsList"
import type { KnownCustomer, RequestData } from "./design/requests/request-model"

// The live Requests list: the reviewed list over the requests of the organization. A press on a row opens the request's own page.
export function RequestsScreen({ requests, known, now, defaultStatus }: { requests: RequestData[]; known: KnownCustomer[]; now: string; defaultStatus?: string }) {
  const router = useRouter()
  return (
    <RequestsList
      requests={requests}
      known={known}
      now={now}
      defaultFilters={defaultStatus ? [{ column: "state", values: [defaultStatus] }] : undefined}
      onOpen={(r) => router.push(`/admin/requests/${encodeURIComponent(r.id)}`)}
    />
  )
}
