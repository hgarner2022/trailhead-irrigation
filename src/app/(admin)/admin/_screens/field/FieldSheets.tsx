"use client"

import { FieldSheet, NewCustomerSheet, QuickCreate, type CreateKind, type NewCustomerValue } from "@/components/blocks/field"
import { WALK_DATA } from "../design/walkthrough/walk-new-job"
import { walkQuotes } from "../design/quotes/quote-store"
import { BookJob } from "./BookJob"
import { visitOfStop } from "./field-facts"
import { PEOPLE } from "./field-app-fixture"
import type { FieldStop } from "./field-model"
import type { FieldViewer } from "./field-search"
import { FieldMove } from "./FieldMove"
import { FieldNewQuote } from "./FieldQuotes"

// The sheets the app opens over any screen (Storybook only): "+" (Book a job, Send a quote, New customer) and Place, which gives a visit waiting on Unscheduled a day and a person. Kept out of FieldApp so it stays one readable file.

export interface FieldSheetsProps {
  sheet: CreateKind | "menu" | null
  setSheet: (s: CreateKind | "menu" | null) => void
  closeSheet: () => void
  customerId?: string
  /** the customer of the stop that is open ("Christopher Bishop"): offered first in Book a job when the office has them */
  stopCustomer?: string
  role: "tech" | "admin"
  viewer: FieldViewer
  fresh: NewCustomerValue
  setFresh: (v: NewCustomerValue) => void
  /** the Unscheduled stop being placed */
  placing?: FieldStop
  stopPlaced: (day: string) => void
  onClosePlace: () => void
  day: string
  onOpenJob: (id: string) => void
  onQuoteCreated: (id: string) => void
}

export function FieldSheets({ sheet, setSheet, closeSheet, customerId, stopCustomer, role, viewer, fresh, setFresh, placing, stopPlaced, onClosePlace, day, onOpenJob, onQuoteCreated }: FieldSheetsProps) {
  return (
    <>
      <FieldSheet open={sheet === "menu"} onOpenChange={(o) => !o && setSheet(null)} title="Create">
        <QuickCreate onPick={(k) => setSheet(k)} />
      </FieldSheet>
      <BookJob open={sheet === "book"} onOpenChange={(o) => !o && closeSheet()} customerId={customerId ?? WALK_DATA.clients.find((c) => `${c.firstName} ${c.lastName ?? ""}`.trim() === stopCustomer)?.id} role={role} onNewQuote={() => (closeSheet(), setSheet("quote"))} onOpenJob={(id) => (closeSheet(), onOpenJob(id))} />
      <FieldNewQuote store={walkQuotes} viewer={viewer} open={sheet === "quote"} onOpenChange={(o) => !o && setSheet(null)} onCreated={(id) => (setSheet(null), onQuoteCreated(id))} />
      {placing && <FieldMove key={placing.id} placing visit={visitOfStop(placing)} today={day} people={role === "admin" ? PEOPLE : undefined} open onOpenChange={(o) => !o && onClosePlace()} onMoved={stopPlaced} />}
      <FieldSheet open={sheet === "customer"} onOpenChange={(o) => !o && closeSheet()} title="New customer" primary={{ label: "Add customer", disabled: !fresh.name.trim() || !fresh.mobile.trim() || !fresh.street.trim(), onClick: closeSheet }}>
        <NewCustomerSheet value={fresh} onChange={setFresh} />
      </FieldSheet>
    </>
  )
}
