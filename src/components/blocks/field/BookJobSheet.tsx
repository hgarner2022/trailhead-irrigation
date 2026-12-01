"use client"

import { Search, X } from "lucide-react"
import { DayCalendar } from "@/components/blocks/DayCalendar"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { OFFICE_STARTS, type DayTimeOffer, type DayTimePick } from "@/lib/booking/day-time"
import { ChoiceRows, type ChoiceRow } from "./ChoiceRows"
import { FieldSection } from "./FieldSection"

// "Book a job" (the research, 2.1): ONE sheet, customer first, then the service with its price in the row, then the day and time, then the footer's "Book and text Andrea". The customer step is one search box (name,
// phone or street); a hit is one tap and shows as a chosen line with a Change. Day first is the soonest open day, "No day yet" is a plain choice (the office places it), and a time is a chip. Nothing here is a wizard:
// everything is on one scroll, so a dropped signal loses nothing. Pure props; the screen owns the state and the footer.

export interface BookCustomer {
  id: string
  name: string
  line: string
}

export interface BookJobSheetProps {
  query: string
  onQuery: (q: string) => void
  results: BookCustomer[]
  customer?: BookCustomer
  onCustomer: (id: string) => void
  onClearCustomer: () => void
  /** the catalogue, one row each: the name and the price as `detail` */
  services: ChoiceRow[]
  service: string
  onService: (id: string) => void
  offers: DayTimeOffer[]
  day: DayTimePick
  onDay: (next: DayTimePick) => void
  /** "Add a new customer" is the office's New job; the field sheet only finds one */
  onNewCustomer?: () => void
  /** the office's New job also asks the zones (the price follows them), who takes it and a note */
  zones?: string
  onZones?: (zones: string) => void
  who?: { value: string; options: { id: string; name: string }[]; onChange: (id: string) => void }
  notes?: string
  onNotes?: (notes: string) => void
}

export function BookJobSheet({ query, onQuery, results, customer, onCustomer, onClearCustomer, services, service, onService, offers, day, onDay, onNewCustomer, zones, onZones, who, notes, onNotes }: BookJobSheetProps) {
  return (
    <div data-slot="field-book" className="flex flex-col gap-6">
      <FieldSection id="book-customer" title="Customer">
        {customer ? (
          <div className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2">
            <div className="min-w-0">
              <p className="type-admin-label text-navy">{customer.name}</p>
              <p className="type-admin-meta text-foreground [overflow-wrap:anywhere]">{customer.line}</p>
            </div>
            <button type="button" onClick={onClearCustomer} aria-label="Change customer" className="flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-lg text-navy hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
              <X className="size-6" aria-hidden />
            </button>
          </div>
        ) : (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-foreground" aria-hidden />
              <Input type="search" aria-label="Find a customer" placeholder="Name, phone or street" value={query} onChange={(e) => onQuery(e.target.value)} className="h-14 pl-12 type-admin-body md:type-admin-body" />
            </div>
            {query.trim().length > 0 && (
              <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                {results.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => onCustomer(c.id)} className="min-h-12 flex w-full cursor-pointer flex-col justify-center px-4 py-2 text-left hover:bg-stone focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                      <span className="type-admin-label text-navy">{c.name}</span>
                      <span className="type-admin-meta text-foreground">{c.line}</span>
                    </button>
                  </li>
                ))}
                {results.length === 0 && <li className="px-4 py-4 type-admin-body">No customer found.</li>}
              </ul>
            )}
            {onNewCustomer && (
              <button type="button" onClick={onNewCustomer} className="min-h-12 cursor-pointer rounded-lg border border-border px-4 type-admin-label text-navy hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
                New customer
              </button>
            )}
          </>
        )}
      </FieldSection>
      <FieldSection id="book-service" title="Service">
        <ChoiceRows legend="Service" options={services} value={service} onChange={onService} />
      </FieldSection>
      {onZones && (
        <FieldSection id="book-zones" title="Zones">
          <Input inputMode="numeric" aria-label="Zones" value={zones ?? ""} onChange={(e) => onZones(e.target.value.replace(/\D/g, ""))} className="h-12 w-28" />
        </FieldSection>
      )}
      <FieldSection id="book-day" title="Day">
        <DayCalendar offers={offers} value={day} onChange={onDay} legend="Day" density="sheet" headingLevel={3} free={{ from: offers[0]?.day ?? "2026-11-13", timesFor: () => OFFICE_STARTS }} anyTime />
      </FieldSection>
      {who && who.options.length > 1 && (
        <FieldSection id="book-who" title="Who">
          <ChoiceRows legend="Who" options={who.options.map((o) => ({ value: o.id, label: o.name }))} value={who.value} onChange={who.onChange} />
        </FieldSection>
      )}
      {onNotes && (
        <FieldSection id="book-notes" title="Notes">
          <Textarea aria-label="Notes" value={notes ?? ""} onChange={(e) => onNotes(e.target.value)} rows={3} className="type-admin-body md:type-admin-body" />
        </FieldSection>
      )}
    </div>
  )
}
