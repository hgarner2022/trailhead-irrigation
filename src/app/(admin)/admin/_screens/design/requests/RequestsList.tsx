"use client"

import { useMemo } from "react"
import { useBulkRemove, type BulkRemoveOptions } from "@/components/blocks/BulkRemove"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { PageHeader } from "@/components/blocks/PageHeader"
import { StatusPill } from "@/components/blocks/StatusPill"
import { requestStays } from "@/lib/quotes/delete-rules"
import { ARCHIVE_REASONS, REQUEST_PILL, REQUEST_STATES, SERVICE_FILTER, cameIn, fullName, listOrder, KNOWN_CUSTOMERS, matchOf, newCount, openRequests, serviceWords, stateOf, type KnownCustomer, type RequestData, type RequestState } from "./request-model"

// The Requests list (docs/plans/2026-11-20-requests-and-quotes-research.md, 4.2; Hannah's answers 1 and 2 of Nov 20 2026): one DataGrid shaped like Jobs,
// New first. A request is a held record of someone who is not a customer yet, so the row says who asked, which customer they match (the name as text, or "No
// match"; the request's page links the customer, once), what they asked for, the town, when it came in and a status pill: New, Seen or Archived. A request that became a job has left the list (Hannah, Nov 20 2026: it moves into the job). Search is by name, street, phone or
// service; Status and Service are the filters. The name is the row's one link and the whole row opens the request. Pure props.

const STATE_WORDS: Record<RequestState, string> = { new: "New", seen: "Seen", archived: "Archived" }

interface Row extends RequestData {
  state: RequestState
  matchId: string
  matchName: string
  cameInWords: string
}

const columns: GridColumnDef<Row>[] = [
  { id: "name", accessorFn: (r) => `${fullName(r)} ${r.street} ${r.phone} ${r.service}`, header: "Request", cell: ({ row }) => fullName(row.original), meta: { csv: (r) => fullName(r as Row) } },
  {
    id: "match",
    accessorFn: (r) => r.matchName,
    header: "Customer",
    cell: ({ row }) => (row.original.matchId ? row.original.matchName : <span className="text-muted-foreground">No match</span>),
    meta: { csv: (r) => (r as Row).matchName || "No match" },
  },
  { id: "service", accessorFn: (r) => serviceWords(r), header: "Asked for" },
  { id: "town", accessorFn: (r) => r.town || "Not given", header: "City" },
  { id: "came", accessorKey: "receivedAt", header: "Came in", cell: ({ row }) => row.original.cameInWords, meta: { csv: (r) => (r as Row).receivedAt } },
  { id: "state", accessorKey: "state", header: "Status", cell: ({ row }) => <StatusPill status={REQUEST_PILL[row.original.state].status} label={REQUEST_PILL[row.original.state].label} />, meta: { csv: (r) => STATE_WORDS[(r as Row).state] } },
]

/** On a phone: who, what and where, the status, and when it came in. */
const card: GridCardSlots = { title: "name", line: ["service", "town"], state: "state", when: ["came"] }

export interface RequestsListProps {
  requests: readonly RequestData[]
  /** the moment "Came in" is counted from */
  now: string
  onOpen: (request: RequestData) => void
  /** Status chips already set on first render (a link from Home: New) */
  defaultFilters?: { column: string; values: string[] }[]
  /** the customers a request is matched against; the prototype's by default */
  known?: readonly KnownCustomer[]
  /** bulk archive and delete; without them the list has no checkboxes */
  onArchive?: BulkRemoveOptions<RequestData>["onArchive"]
  onDelete?: BulkRemoveOptions<RequestData>["onDelete"]
}

export function RequestsList({ requests, now, onOpen, defaultFilters, known = KNOWN_CUSTOMERS, onArchive, onDelete }: RequestsListProps) {
  const bulk = useBulkRemove<RequestData>({
    noun: ["request", "requests"],
    onArchive,
    onDelete,
    reasons: ARCHIVE_REASONS,
    archiveStays: (r) => (r.archived ? "Already archived" : undefined),
    deleteStays: requestStays,
  })
  const rows = useMemo<Row[]>(
    () =>
      listOrder(openRequests(requests)).map((r) => {
        const m = matchOf(r, known)
        return { ...r, state: stateOf(r), matchId: m?.customer.id ?? "", matchName: m?.customer.name ?? "", cameInWords: cameIn(r, now) }
      }),
    [requests, now, known],
  )
  const open = openRequests(requests)
  const fresh = newCount(requests)
  return (
    <div data-slot="requests-list">
      <PageHeader title="Requests" context={open.length === 0 ? "No requests yet." : `${open.length} ${open.length === 1 ? "request" : "requests"}. ${fresh} new.`} />
      <DataGrid
        columns={columns}
        bulkActions={bulk.actions}
        card={card}
        data={rows}
        getRowId={(r: Row) => r.id}
        search={{ column: "name", placeholder: "Search by name or street" }}
        filters={[
          { column: "state", label: "Status", options: REQUEST_STATES.map((value) => ({ value, label: STATE_WORDS[value] })) },
          { column: "service", label: "Asked for", options: SERVICE_FILTER.map((s) => ({ value: s, label: s })) },
        ]}
        defaultFilters={defaultFilters}
        onOpen={(r) => onOpen(r)}
        rowOpens
        exportName="requests"
        pageSize={25}
        noMatchTitle="No requests match."
        emptyTitle="No requests yet"
        emptyLine="A request from the website shows here until you make a job of it or archive it."
      />
      {bulk.dialog}
    </div>
  )
}
