"use client"

import { useState } from "react"
import { Check, Search, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { EmptyState } from "./EmptyState"
import { StatusPill, type PillStatus } from "./StatusPill"

// The phone form of an office list, the first example of the Everything door tuned for a phone (docs/plans/2026-12-01-field-app-research.md, section 0; Hannah, Dec 1 2026: the Jobs list stacked Search, Status, Who, Billing, Job,
// Columns and Export over half the screen, repeated "Unscheduled" on a card and drew stray dashes). This is the shape: ONE search box and ONE Filter button (a bottom sheet holding every filter, a count on the button while any
// is on), then a short list of cards. A card is the name, one status pill, ONE line for the day or next step, and the money word at the right; a part with nothing to say is left out, never drawn as a dash, and a word is never
// said twice (the pill says Unscheduled, so the line does not). No Columns, no Export. Pure props; the screen owns the data.

export interface PhoneListRow {
  id: string
  title: string
  /** the quiet line under the title (the service, the street) */
  line?: string
  status?: PillStatus
  /** the day or the next step; left out when the status already says it */
  when?: string
  /** the money word at the right */
  money?: string
  /** the row's one action in words (Remind), INSIDE the card; the rest of the card opens the record */
  action?: { label: string; onPress: () => void; disabled?: boolean }
}

export interface PhoneListFilter {
  id: string
  label: string
  options: { value: string; label: string }[]
  value: string[]
}

export interface PhoneListProps {
  rows: PhoneListRow[]
  query: string
  onQuery: (q: string) => void
  placeholder: string
  filters?: PhoneListFilter[]
  onFilter?: (id: string, value: string[]) => void
  onOpen?: (id: string) => void
  emptyTitle: string
  emptyLine?: string
  className?: string
}

export function PhoneList({ rows, query, onQuery, placeholder, filters = [], onFilter, onOpen, emptyTitle, emptyLine, className }: PhoneListProps) {
  const [open, setOpen] = useState(false)
  const active = filters.reduce((n, f) => n + f.value.length, 0)
  return (
    <div data-slot="phone-list" className={cn("flex flex-col gap-3", className)}>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label={placeholder} placeholder={placeholder} value={query} onChange={(e) => onQuery(e.target.value)} className="h-12 pl-9" />
        </div>
        {filters.length > 0 && <PhoneFilterButton active={active} onClick={() => setOpen(true)} />}
      </div>
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2">
          <EmptyState title={emptyTitle} line={emptyLine} size="sm" className="w-full rounded-lg border border-border bg-background" />
          {(query || filters.some((f) => f.value.length > 0)) && (
            <Button type="button" variant="outline" size="touch" className="h-12" onClick={() => (onQuery(""), filters.forEach((f) => onFilter?.(f.id, [])))}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.id} className="overflow-hidden rounded-lg border border-border bg-background">
              <button type="button" onClick={() => onOpen?.(r.id)} className="flex min-h-16 w-full cursor-pointer items-start justify-between gap-3 p-4 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="type-admin-section text-navy [overflow-wrap:anywhere]">{r.title}</span>
                  {r.line && <span className="type-admin-body text-foreground [overflow-wrap:anywhere]">{r.line}</span>}
                  {(r.status || r.when) && (
                    <span className="flex flex-wrap items-center gap-2">
                      {r.status && <StatusPill status={r.status} />}
                      {r.when && <span className="type-admin-body text-muted-foreground">{r.when}</span>}
                    </span>
                  )}
                </span>
                {r.money && <span className="shrink-0 text-right type-admin-body tabular-nums">{r.money}</span>}
              </button>
              {r.action && (
                <div className="border-t border-border px-4 py-1">
                  <button type="button" disabled={r.action.disabled} onClick={r.action.onPress} className="min-h-12 cursor-pointer type-admin-label text-primary-dark outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:text-muted-foreground">
                    {r.action.label}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <PhoneFilterSheet open={open} onOpenChange={setOpen} filters={filters} onFilter={(id, value) => onFilter?.(id, value)} />
    </div>
  )
}

/** The ONE Filter button of a phone list: a count while any filter is on, drawn on the button's corner so the button keeps its width and the search hint beside it is never cut off. */
export function PhoneFilterButton({ active, onClick, disabled }: { active: number; onClick: () => void; disabled?: boolean }) {
  return (
    <Button type="button" variant="outline" className="relative h-12 shrink-0 px-4" onClick={onClick} disabled={disabled} aria-label={active ? `Filter, ${active} on` : "Filter"}>
      <SlidersHorizontal className="size-4" aria-hidden />
      Filter
      {active > 0 && <span className="absolute -top-2 -right-2 rounded-full bg-navy px-2 type-admin-caption normal-case tracking-normal text-white">{active}</span>}
    </Button>
  )
}

/** The bottom sheet the Filter button opens: every filter of the list as a group of 48px checkbox rows, Clear and Done. The office grids use it on a phone too (`DataGridToolbar`), so a phone list never shows a row of filter menus. */
export function PhoneFilterSheet({ open, onOpenChange, filters, onFilter }: { open: boolean; onOpenChange: (open: boolean) => void; filters: PhoneListFilter[]; onFilter: (id: string, value: string[]) => void }) {
  const active = filters.reduce((n, f) => n + f.value.length, 0)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" data-slot="phone-filter-sheet" className="max-h-[85dvh] gap-0 rounded-t-xl p-0">
        <SheetHeader className="px-4 pt-5 pb-2 text-left">
          <SheetTitle className="type-heading text-navy">Filter</SheetTitle>
          <SheetDescription className="sr-only">Pick what the list shows.</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {filters.map((f) => (
            <fieldset key={f.id} className="mt-3">
              <legend className="type-admin-caption text-muted-foreground">{f.label}</legend>
              <ul className="mt-2 flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
                {f.options.map((o) => {
                  const on = f.value.includes(o.value)
                  return (
                    <li key={o.value}>
                      <button type="button" role="checkbox" aria-checked={on} onClick={() => onFilter(f.id, on ? f.value.filter((v) => v !== o.value) : [...f.value, o.value])} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 px-4 type-admin-body hover:bg-stone focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:outline-none">
                        {o.label}
                        {on && <Check className="size-5 text-navy" aria-hidden />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </fieldset>
          ))}
        </div>
        <SheetFooter className="grid grid-cols-2 gap-3 border-t border-border px-4 pt-3 pb-4">
          <Button type="button" variant="outline" className="h-12" disabled={active === 0} onClick={() => filters.forEach((f) => f.value.length && onFilter(f.id, []))}>
            Clear
          </Button>
          <Button type="button" className="h-12" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
