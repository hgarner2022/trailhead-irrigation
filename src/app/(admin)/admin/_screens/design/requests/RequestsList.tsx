"use client"

import { useMemo } from "react"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { PageHeader } from "@/components/blocks/PageHeader"
import { StatusPill } from "@/components/blocks/StatusPill"
import { ViewTabs, inOrder, useListViews, type ListView } from "@/components/blocks/ListViews"
import { REQUEST_COLUMN_ORDER, REQUEST_VIEWS } from "../../list-view-sets"
import { REQUEST_PILL, cameIn, fullName, listOrder, KNOWN_CUSTOMERS, matchOf, newCount, openRequests, serviceWords, stateOf, type KnownCustomer, type RequestData, type RequestState } from "./request-model"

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
  { id: "town", accessorFn: (r) => r.town || "Not given", header: "Town" },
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
  /** the view open on first render (a link from Home: "new"); Open when not given */
  initialView?: string
  /** the customers a request is matched against; the prototype's by default */
  known?: readonly KnownCustomer[]
}

export function RequestsList({ requests, now, onOpen, initialView, known = KNOWN_CUSTOMERS }: RequestsListProps) {
  const rows = useMemo<Row[]>(
    () =>
      listOrder(openRequests(requests)).map((r) => {
        const m = matchOf(r, known)
        return { ...r, state: stateOf(r), matchId: m?.customer.id ?? "", matchName: m?.customer.name ?? "", cameInWords: cameIn(r, now) }
      }),
    [requests, now, known],
  )
  const shown = useListViews(rows, REQUEST_VIEWS as ListView<Row>[], initialView)
  const cols = useMemo(() => inOrder(columns, REQUEST_COLUMN_ORDER), [])
  // the count is what is still waiting, and "Asked for" lists what people did ask for
  const open = openRequests(requests).filter((r) => stateOf(r) !== "archived")
  const asked = [...new Set(rows.map(serviceWords))].sort()
  const fresh = newCount(requests)
  return (
    <div data-slot="requests-list">
      <PageHeader title="Requests" context={open.length === 0 ? "No requests yet." : `${open.length} ${open.length === 1 ? "request" : "requests"}. ${fresh} new.`} />
      <ViewTabs tabs={shown.tabs} value={shown.view} onChange={shown.setView} />
      <DataGrid
        columns={cols}
        card={card}
        data={shown.data}
        getRowId={(r: Row) => r.id}
        search={{ column: "name", placeholder: "Search by name or street" }}
        filters={[
          { column: "service", label: "Asked for", options: asked.map((s) => ({ value: s, label: s })) },
        ]}
        onOpen={(r) => onOpen(r)}
        rowOpens
        exportName="requests"
        pageSize={25}
        noMatchTitle="No requests match."
        emptyTitle={rows.length ? "No requests match." : "No requests yet"}
        emptyLine={rows.length ? "" : "A request from the website shows here until you make a job of it or archive it."}
      />
    </div>
  )
}
