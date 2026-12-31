"use client"

import { useRouter } from "next/navigation"
import { archiveRequests, deleteRequests } from "../(shell)/bulk-actions"
import { reasonKey, type ArchiveReasonKey } from "@/lib/admin/requests-quotes"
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
      onArchive={async (picked, reason) => {
        const out = await archiveRequests(picked.map((r) => r.id), reasonKey(reason) as ArchiveReasonKey)
        return out.ok ? { ok: true as const } : { ok: false as const, message: out.message }
      }}
      onDelete={async (picked) => {
        const out = await deleteRequests(picked.map((r) => r.id))
        return out.ok ? { ok: true as const } : { ok: false as const, message: out.message }
      }}
      onOpen={(r) => router.push(`/admin/requests/${encodeURIComponent(r.id)}`)}
    />
  )
}
