"use client"

import { useMemo, useState } from "react"
import { PageHeader } from "@/components/blocks/PageHeader"
import { PhoneList, type PhoneListRow } from "@/components/blocks/PhoneList"
import { money } from "@/lib/admin/format"
import { INVOICE_PILL, INVOICE_ROWS, INVOICE_STATUSES } from "../design/invoice-fixtures"
import { QUOTE_PILL, QUOTES_NOW, ago, dayOf } from "../design/quotes/quote-model"
import { quoteRowsOf, QUOTE_STATES, waitingCount } from "../design/quotes/quote-list-model"
import { useQuotes } from "../design/quotes/quote-store"
import { REQUEST_PILL, listOrder, newCount, stateOf } from "../design/requests/request-model"
import { useRequests } from "../design/requests/request-store"
import { customerRows } from "../design/walkthrough/data"

// The ONE phone pattern for the office's lists inside the app (docs/plans/2026-12-02-field-app-holistic-design.md, 5.6; Hannah, Dec 2 2026): a title and one summary line, one search, one Filter button and its sheet, then cards with one
// layout (title, what, one state pill, the day line, money at the right), the row's action INSIDE the card, the whole card opening the record in the app. No stat tiles, no status tab strip. Quotes, Invoices, Requests and Customers.

interface Shape {
  title: string
  summary: string
  placeholder: string
  rows: (PhoneListRow & { kind: string })[]
  filterLabel: string
  options: { value: string; label: string }[]
  empty: string
}

function OfficeList({ shape, onOpen }: { shape: Shape; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState("")
  const [kinds, setKinds] = useState<string[]>([])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return shape.rows.filter((r) => (kinds.length === 0 || kinds.includes(r.kind)) && (!q || `${r.title} ${r.line ?? ""}`.toLowerCase().includes(q)))
  }, [shape.rows, kinds, query])
  return (
    <>
      <PageHeader title={shape.title} context={shape.summary} />
      <PhoneList rows={shown} query={query} onQuery={setQuery} placeholder={shape.placeholder} filters={[{ id: "kind", label: shape.filterLabel, options: shape.options, value: kinds }]} onFilter={(_, v) => setKinds(v)} onOpen={onOpen} emptyTitle={`No ${shape.title.toLowerCase()} match.`} emptyLine={shape.empty} />
    </>
  )
}

export function FieldQuotesList({ onOpen }: { onOpen: (id: string) => void }) {
  const quotes = Object.values(useQuotes())
  const rows = quoteRowsOf(quotes, QUOTES_NOW)
  const waiting = waitingCount(quotes)
  const shape: Shape = {
    title: "Quotes",
    summary: `${waiting} waiting for an answer`,
    placeholder: "Search by number or name",
    filterLabel: "Status",
    options: QUOTE_STATES.map((s) => ({ value: s, label: QUOTE_PILL[s].label })),
    empty: "Clear the filter to see every quote.",
    rows: rows.map((r) => ({ id: r.id, kind: r.state, title: r.id, line: `${r.customer} · ${r.service}`, status: QUOTE_PILL[r.state].status, when: r.sentOn ? `Sent ${dayOf(r.sentOn)}, ${ago(r.sentOn, QUOTES_NOW)}` : "Not sent", money: money(r.amount), ...(r.state === "sent" ? { action: { label: r.remindedToday ? "Reminded today" : "Remind", disabled: r.remindedToday, onPress: () => onOpen(r.id) } } : {}) })),
  }
  return <OfficeList shape={shape} onOpen={onOpen} />
}

export function FieldInvoicesList({ onOpen }: { onOpen: (id: string) => void }) {
  const late = INVOICE_ROWS.filter((r) => r.status === "past-due")
  const shape: Shape = {
    title: "Invoices",
    summary: `${late.length} past due, ${money(late.reduce((n, r) => n + r.balance, 0))} unpaid`,
    placeholder: "Search by number or name",
    filterLabel: "Status",
    options: INVOICE_STATUSES.map((s) => ({ value: s, label: INVOICE_PILL[s].label })),
    empty: "Clear the filter to see every invoice.",
    rows: INVOICE_ROWS.map((r) => ({ id: r.id, kind: r.status, title: r.number, line: `${r.customer} · ${r.jobName}`, status: INVOICE_PILL[r.status].pill, when: r.status === "paid" ? undefined : `Due ${dayOf(r.dueOn)}`, money: money(r.status === "paid" ? r.amount : r.balance), ...(r.status === "past-due" ? { action: { label: r.remindedToday ? "Reminded today" : "Remind", disabled: r.remindedToday, onPress: () => onOpen(r.id) } } : {}) })),
  }
  return <OfficeList shape={shape} onOpen={onOpen} />
}

export function FieldRequestsList({ onOpen }: { onOpen: (id: string) => void }) {
  const requests = useRequests()
  const shape: Shape = {
    title: "Requests",
    summary: `${newCount(requests)} new`,
    placeholder: "Search by name or street",
    filterLabel: "Status",
    options: (["new", "seen", "archived"] as const).map((s) => ({ value: s, label: REQUEST_PILL[s].label })),
    empty: "Clear the filter to see every request.",
    rows: listOrder(requests).map((r) => ({ id: r.id, kind: stateOf(r), title: `${r.first} ${r.last}`, line: [r.service || "Question", r.street, r.town].filter(Boolean).join(" · "), status: REQUEST_PILL[stateOf(r)].status })),
  }
  return <OfficeList shape={shape} onOpen={onOpen} />
}

export function FieldCustomersList({ onOpen }: { onOpen: (id: string) => void }) {
  const rows = customerRows()
  const shape: Shape = {
    title: "Customers",
    summary: `${rows.length} customers`,
    placeholder: "Search by name or street",
    filterLabel: "Customers",
    options: [{ value: "unpaid", label: "Unpaid" }, { value: "pass", label: "Season Pass" }],
    empty: "Clear the filter to see every customer.",
    rows: rows.map((r) => ({ id: r.id, kind: r.unpaid > 0 ? "unpaid" : r.pass ? "pass" : "other", title: r.name, line: r.street, when: r.next === "None" ? undefined : `Next visit ${r.next}`, money: r.unpaid > 0 ? `${money(r.unpaid)} unpaid` : undefined })),
  }
  return <OfficeList shape={shape} onOpen={onOpen} />
}
