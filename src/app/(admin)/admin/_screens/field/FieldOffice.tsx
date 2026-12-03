"use client"

import { useRef } from "react"
import { FieldHeader } from "@/components/blocks/field"
import { useAdminBar } from "@/components/blocks/admin-bar"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"
import { RecordNotFound } from "../design/RecordStates"
import { RouteScreen } from "../design/walkthrough/WalkScreens"
import { parseHref, type Route } from "../design/walkthrough/routes"
import { allRows, customerIdOf } from "../design/walkthrough/jobs-data"
import { canSeeCustomer, ownRows, type FieldViewer } from "./field-search"
import { canSeeQuote } from "./quote-access"
import { CustomerStrip } from "./CustomerStrip"
import { FieldCustomersList, FieldInvoicesList, FieldQuotesList, FieldRequestsList } from "./FieldOfficeLists"
import { useOfficeFold } from "./OfficeFold"
import type { MessagePerson } from "./messages-model"

// The office's own pages inside the phone app (the lists Search leads to, and every record page): the same screens the office draws, on the phone's shell. A tech reads only the customers and jobs tied to his own visits.

export interface FieldOfficeProps {
  route: Route
  role: "admin" | "tech"
  viewer: FieldViewer
  people: readonly MessagePerson[]
  /** open another office route; a job that is a visit of this app opens the stop */
  go: (route: Route) => void
  onText: (clientId: string) => void
  onBack: () => void
  onNew: () => void
  onNewQuote: () => void
}

const CRUMB: Partial<Record<Route["screen"], string>> = { customer: "Customers", job: "Jobs", quote: "Quotes", invoice: "Invoices", request: "Requests" }

export const jobCustomer = (jobId: string) => { const r = allRows().find((x) => x.id === jobId); return r ? customerIdOf(r.name) : undefined }

export function FieldOffice({ route, role, viewer, people, go, onText, onBack, onNew, onNewQuote }: FieldOfficeProps) {
  const recordRef = useRef<HTMLDivElement>(null)
  const inShell = useAdminBar() !== null
  useOfficeFold(recordRef, true)
  const jobRows = () => ownRows(allRows(), (r) => customerIdOf(r.name), viewer)
  const notMine = (r: Route) => role === "tech" && ((r.screen === "customer" && !canSeeCustomer(r.id ?? "", viewer)) || (r.screen === "job" && !jobRows().some((x) => x.id === r.id)))
  const gated = route.screen === "reports" || route.screen === "settings"
  const open1 = (screen: Route["screen"]) => (id: string) => go({ screen, id } as Route)
  if (role === "admin" && !("id" in route && route.id)) {
    if (route.screen === "quotes") return <FieldQuotesList onOpen={open1("quote")} />
    if (route.screen === "invoices") return <FieldInvoicesList onOpen={open1("invoice")} />
    if (route.screen === "requests") return <FieldRequestsList onOpen={open1("request")} />
    if (route.screen === "customers") return <FieldCustomersList onOpen={open1("customer")} />
  }
  const text = (customerId: string) => () => { const p = people.find((x) => x.customerId === customerId); if (p) onText(p.clientId) }
  const customerId = route.screen === "job" && route.id ? jobCustomer(route.id) : route.screen === "customer" ? route.id : undefined
  return (
    <div
      ref={recordRef}
      data-slot="field-record"
      data-shell={inShell || undefined}
      className="data-[shell]:[&_[data-slot=record-page-header]>a:first-child]:hidden [&_article]:mx-[-1rem] [&_article]:w-[calc(100%+2rem)] [&_article]:mt-[-0.75rem] [&_article]:max-w-none"
      onClickCapture={(e) => {
        // the office's own links (a job title, a customer name) move inside the field's shell, as the walkthrough does
        const a = (e.target as HTMLElement).closest("a[href]")
        const to = a ? parseHref(a.getAttribute("href") ?? "") : null
        if (a && to) (e.preventDefault(), e.stopPropagation(), go(to))
      }}
    >
      {/* in the phone's frame the record's crumb ("‹ Jobs") is the frame header's, never an empty row with the mark */}
      {!gated && !notMine(route) && CRUMB[route.screen] && <FieldHeader crumbOnly title={CRUMB[route.screen]!} back={{ label: CRUMB[route.screen]!, onBack }} />}
      {customerId && !gated && !notMine(route) && <CustomerStrip customerId={customerId} within={recordRef} onText={text(customerId)} />}
      {/* a record's page has its own crumb to its list: one way back, never two */}
      {gated ? <AdminErrorState kind="not-found" /> : notMine(route) ? <RecordNotFound section={route.screen === "customer" ? "customers" : "jobs"} /> : <RouteScreen route={route} rows={jobRows()} canSeeCustomer={(id) => canSeeCustomer(id, viewer)} onBack={onBack} onOpenJob={(id, visit) => go(visit ? { screen: "job", id, visit } : { screen: "job", id })} onOpenCustomer={(id) => go({ screen: "customer", id })} onOpenRequest={(id) => go({ screen: "request", id })} onNew={onNew} onNewQuote={onNewQuote} canSeeQuote={(q) => canSeeQuote(q, viewer)} jobStates={false} tech={role === "tech"} />}
    </div>
  )
}
