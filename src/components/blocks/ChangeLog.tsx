"use client"

import { useMemo } from "react"
import type { SettingsChange } from "@/lib/admin/types"
import { TIME_ZONE, shortDate } from "@/lib/admin/format"
import { DataGrid, type GridColumnDef } from "./DataGrid"
import type { GridCardSlots } from "./DataGridCard"
import { EmptyState } from "./EmptyState"

// Who changed which setting, when, and from what to what: one row per change, newest first, in the words the settings reducers wrote.
// A paged table (Hannah, Dec 28 2026: "a paginated table, default to 5"): Date, Who, Change. It is a `DataGrid` underneath, so it
// sorts and pages like every other table and its rows are cards on a phone; a change is not a record with a page, so nothing in a
// row is a link. The times are read in Mountain time. Client component.

export interface ChangeLogProps {
  changes: SettingsChange[]
  /** Rows per page; default 5 */
  pageSize?: number
  className?: string
}

interface Row {
  id: string
  at: string
  date: string
  who: string
  change: SettingsChange
}

const clock = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso)).toLowerCase()

const COLUMNS: GridColumnDef<Row>[] = [
  {
    id: "date",
    accessorKey: "at",
    header: "Date",
    cell: ({ row }) => (
      <time dateTime={row.original.at} className="whitespace-nowrap text-muted-foreground">
        {row.original.date}
      </time>
    ),
    meta: { bare: true },
  },
  { id: "who", accessorKey: "who", header: "Who", cell: ({ row }) => <span className="[overflow-wrap:anywhere]">{row.original.who}</span> },
  {
    id: "change",
    accessorFn: (r) => r.change.field,
    header: "Change",
    cell: ({ row }) => {
      const { field, from, to } = row.original.change
      return (
        <span data-slot="change-words" className="block min-w-0 [overflow-wrap:anywhere]">
          <span className="font-medium text-foreground">{field}</span>
          <span className="text-muted-foreground">{` from `}</span>
          <span className="text-foreground">{from}</span>
          <span className="text-muted-foreground">{` to `}</span>
          <span className="text-foreground">{to}</span>
        </span>
      )
    },
  },
]

/** On a phone: the change, who made it, and when. */
const CARD: GridCardSlots = { title: "change", line: ["who"], when: ["date"] }

const getRowId = (row: Row) => row.id

export function ChangeLog({ changes, pageSize = 5, className }: ChangeLogProps) {
  // Newest first; entries with the same time keep the order they were logged in, latest on top.
  const rows = useMemo<Row[]>(
    () =>
      changes
        .map((change, i) => ({ change, i }))
        .sort((a, b) => (a.change.at < b.change.at ? 1 : a.change.at > b.change.at ? -1 : b.i - a.i))
        .map(({ change }) => ({ id: change.id, at: change.at, date: `${shortDate(change.at, TIME_ZONE)}, ${clock(change.at)}`, who: change.who, change })),
    [changes],
  )
  if (changes.length === 0) {
    return <EmptyState className={className} size="sm" title="No changes yet" line="Every edit made here is listed with who made it." />
  }
  return (
    <div data-slot="change-log" className={className}>
      <DataGrid columns={COLUMNS} data={rows} getRowId={getRowId} pageSize={pageSize} toolbar={false} card={CARD} />
    </div>
  )
}
