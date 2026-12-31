"use client"

import { cn } from "@/lib/utils"
import type { ReactNode } from "react"
import type { RowData } from "@tanstack/react-table"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import type { GridTable } from "./data-grid-table"
import { DataGridEmpty } from "./DataGridEmpty"

// The grid's phone form (docs/DESIGN.md, Tables): below `md` a screen that declares card slots shows each row as one card instead of a
// sideways table. The row's name is the title line (never truncated; the money word is always on the title's line at the right, and wraps under the title only when the two cannot share it), `state` is the one line that says where it stands (the status pill; left out when the row has none), `when` is the
// day or next, `money` is the money word at the right, and `line` is an optional quiet second line (the service, the street). The whole
// card is the row's open action: a link to the record when the grid's first column has an `href` (the same address the table's name link has), else a button
// calling the same `onOpen`, with the same cells rendered, so a card and a table row can never disagree. A row that is not a record (a `bare` first cell, no `href`, no `onOpen`: a month of a report) is a plain card. Search, filters, the count and the pager stay in DataGrid.

export interface GridCardSlots {
  /** column id shown as the title; the grid's first column when left out */
  title?: string
  /** quiet line under the title: one or more columns, joined with a middle dot */
  line?: string[]
  /** the status pill */
  state?: string
  /** the day or next: one or more columns */
  when?: string[]
  /** the money word, at the right of the card */
  money?: string
  /** a column drawn under the card as its quiet action line (links and buttons cannot sit inside the card's own button) */
  actions?: string
}

/** a row that has an action: the one border is the row's (the card and its action sit inside it), so the action is plainly this card's */
const CARD_WITH_ACTION = "rounded-lg border border-border bg-background"
const CARD = "flex min-h-16 w-full cursor-pointer flex-wrap items-start justify-between gap-x-3 gap-y-1 rounded-lg border border-border bg-background p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

type Row<T extends RowData> = ReturnType<GridTable<T>["getRowModel"]>["rows"][number]

export interface DataGridCardsProps<T extends RowData> {
  table: GridTable<T>
  rows: Row<T>[]
  slots: GridCardSlots
  nameId: string
  loading: boolean
  empty: { hasData: boolean; emptyTitle: string; emptyLine: string; noMatchTitle: string }
  onOpen?: (row: T) => void
  /** the grid has bulk actions: each card gets the row's checkbox beside it */
  selectable?: boolean
  /** "plain": the title is in the body colour, for a row that is not a record with a page (a message) */
  nameTone?: "link" | "plain"
}

function Joined({ parts, className }: { parts: { id: string; node: ReactNode }[]; className?: string }) {
  if (parts.length === 0) return null
  return (
    <span className={className}>
      {parts.map((p, i) => (
        <span key={p.id}>
          {i > 0 && <span aria-hidden>{" · "}</span>}
          {p.node}
        </span>
      ))}
    </span>
  )
}

export function DataGridCards<T extends RowData>({ table, rows, slots, nameId, loading, empty, onOpen, selectable = false, nameTone = "link" }: DataGridCardsProps<T>) {
  const { FlexRender } = table
  if (loading) {
    return (
      <ul data-slot="data-grid-cards" className="space-y-2" aria-busy>
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="rounded-lg border border-border bg-background p-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-3 h-4 w-24" />
          </li>
        ))}
      </ul>
    )
  }
  if (rows.length === 0) {
    return (
      <div data-slot="data-grid-cards" className="rounded-lg border border-border bg-background">
        <DataGridEmpty hasData={empty.hasData} noMatchTitle={empty.noMatchTitle} emptyTitle={empty.emptyTitle} emptyLine={empty.emptyLine} onClear={() => table.setColumnFilters([])} />
      </div>
    )
  }
  return (
    <ul data-slot="data-grid-cards" className="space-y-2">
      {rows.map((row) => {
        const cell = (id: string | undefined): ReactNode => {
          const found = id ? row.getAllCells().find((c) => c.column.id === id) : undefined
          return found ? <FlexRender cell={found} /> : null
        }
        // a part with nothing to say is left out, never drawn as a dash, and a word is never said twice (the pill says Today, so the day line does not)
        const raw = (id: string | undefined) => (id && row.getAllCells().some((c) => c.column.id === id) ? row.getValue(id) : undefined)
        // the word a part shows, where the column says it (`meta.csv`, the written form), else its value: a pill that reads "Today" over a day that reads "Today" is the same word even when their sort values differ
        const word = (id: string | undefined) => {
          const found = id ? row.getAllCells().find((c) => c.column.id === id) : undefined
          const written = found?.column.columnDef.meta?.csv?.(row.original as object)
          return typeof written === "string" ? written : found ? row.getValue(id!) : undefined
        }
        const said = String(word(slots.state) ?? "").toLowerCase()
        const empty = (v: unknown) => v === "" || v === undefined || v === null || (typeof v === "string" && v.trim() === "") || v === 0 || v === "None"
        // the state's own value is never "said twice" by itself: only the other parts are held against it
        const silent = (id: string) => {
          const v = raw(id)
          const w = word(id)
          return empty(v) || (id !== slots.state && typeof w === "string" && said !== "" && w.toLowerCase() === said)
        }
        // a cell that draws nothing (a day or a time the row has not got) is no part: asked of the column's own cell function, so no separator is left standing beside it
        const drawsNothing = (id: string) => {
          const found = row.getAllCells().find((c) => c.column.id === id)
          const def = found?.column.columnDef.cell
          if (!found || typeof def !== "function") return false
          try {
            const out = (def as (ctx: unknown) => ReactNode)(found.getContext())
            return out === null || out === undefined || out === false || out === ""
          } catch {
            return false
          }
        }
        const parts = (ids: string[] | undefined) => (ids ?? []).filter((id) => !silent(id) && !drawsNothing(id)).map((id) => ({ id, node: cell(id) })).filter((p) => p.node !== null && p.node !== undefined && p.node !== false && p.node !== "")
        const href = table.getColumn(nameId)?.columnDef.meta?.href?.(row.original as object)
        // a row that is not a record (a month of a report: its first cell is `bare` and nothing opens it) is a plain card, never a button that does nothing
        const inert = !href && !onOpen && Boolean(table.getColumn(nameId)?.columnDef.meta?.bare)
        const body = (
          <>
            <span data-slot="data-grid-card-top" className="flex w-full flex-wrap items-start justify-between gap-x-3 gap-y-1">
              <span className={nameTone === "plain" ? "block min-w-0 flex-auto font-medium text-foreground [overflow-wrap:anywhere]" : "block min-w-0 flex-auto font-medium text-primary-dark [overflow-wrap:anywhere]"}>{cell(slots.title ?? nameId)}</span>
              {slots.money && !silent(slots.money) && <span className="ml-auto shrink-0 text-right type-admin-body tabular-nums">{cell(slots.money)}</span>}
            </span>
            <span className="block w-full min-w-0 space-y-1">
              <Joined parts={parts(slots.line)} className="block type-admin-body text-foreground" />
              {slots.state && !silent(slots.state) && <span className="block">{cell(slots.state)}</span>}
              <Joined parts={parts(slots.when)} className="block type-admin-body text-muted-foreground" />
            </span>
          </>
        )
        return (
          <li key={row.id} className={cn(selectable && "flex items-start gap-3")}>
            {selectable && (
              <div className="flex min-h-(--control-touch) items-center">
                {/* the box is small; its after layer makes the press the full touch size */}
                <Checkbox aria-label="Select row" className="relative after:absolute after:-inset-3" checked={row.getIsSelected()} onCheckedChange={(checked) => row.toggleSelected(!!checked)} />
              </div>
            )}
            <div className={cn("min-w-0 flex-1", slots.actions && CARD_WITH_ACTION)}>
            {href ? (
              <a href={href} data-slot="data-grid-card" className={cn(CARD, slots.actions && "rounded-b-none border-0 bg-transparent")}>
                {body}
              </a>
            ) : inert ? (
              <div data-slot="data-grid-card" className={cn(CARD, "cursor-default", slots.actions && "rounded-b-none border-0 bg-transparent")}>
                {body}
              </div>
            ) : (
              <button type="button" data-slot="data-grid-card" onClick={() => onOpen?.(row.original)} className={cn(CARD, slots.actions && "rounded-b-none border-0 bg-transparent")}>
                {body}
              </button>
            )}
            {slots.actions && <div data-slot="data-grid-card-actions" className="px-4 pb-1">{cell(slots.actions)}</div>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
