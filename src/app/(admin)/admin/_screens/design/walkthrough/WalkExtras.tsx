"use client"

import { useState } from "react"
import { MessageStory } from "@/emails/messages/MessageStory"
import { JOURNEY_TITLE, MESSAGES, type Journey } from "@/emails/messages/catalog"
import { PageHeader } from "@/components/blocks/PageHeader"
import { cn } from "@/lib/utils"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { EMPTY_SETTINGS } from "@/lib/admin/empty-settings"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"
import { HomeScreen } from "../../HomeScreen"
import { ReportsScreen } from "../../ReportsScreen"
import { ScheduleScreen } from "../../ScheduleScreen"
import { SettingsScreen } from "../../SettingsScreen"
import { RecordNotFound, RecordPageLoading } from "../RecordStates"
import { JobsScreen } from "../../JobsScreen"
import { JOBS_TODAY, jobsData } from "../../jobs-fixture"
import { CustomerPage } from "../CustomerPage"
import { InvoicesPage } from "../InvoicesPage"
import { customerPageOf } from "../customer-fixtures"
import { QuotesList } from "../quotes/QuotesList"
import { QUOTES_NOW } from "../quotes/quote-model"
import { RequestsList } from "../requests/RequestsList"
import { REQUESTS_NOW } from "../requests/request-model"

// The two screens of the admin walkthrough that are not routes (Dec 1 2026): what a customer is sent, and what each screen shows with nothing in it. Both reuse the
// screens the stories draw; nothing is rebuilt and nothing is sent.

function Chips({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cn("min-h-9 rounded-lg border px-2.5 text-sm", value === o.value ? "border-navy bg-navy text-white" : "border-border bg-background hover:bg-stone")}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

const JOURNEYS = Object.keys(JOURNEY_TITLE) as Journey[]

/** Every message, one at a time: pick a group, pick a message, read the text and the email. */
export function MessagesView({ phone = false }: { phone?: boolean }) {
  const [journey, setJourney] = useState<Journey>("Booking and visits")
  const rows = MESSAGES.filter((m) => m.journey === journey)
  const [id, setId] = useState(rows[0]!.id)
  const shown = rows.some((m) => m.id === id) ? id : rows[0]!.id
  return (
    <div data-slot="walk-messages" className="space-y-4">
      <PageHeader title="Messages" />
      <Chips label="Messages by group" value={journey} onChange={(v) => setJourney(v as Journey)} options={JOURNEYS.map((j) => ({ value: j, label: j }))} />
      <Chips label="Message" value={shown} onChange={setId} options={rows.map((m) => ({ value: m.id, label: m.name }))} />
      <MessageStory key={shown} id={shown} view={phone ? "phone" : "laptop"} />
    </div>
  )
}

const LIVE = snapshot as AdminData
const LIVE_TODAY = "2026-11-12T19:56:30Z"
const NO_DATA: AdminData = { ...LIVE, clients: [], visits: [], jobs: [], quotes: [], invoices: [], passes: [], monthTotals: [], attention: [], settingsChanges: [], messages: [] }
const NOTHING_SET: AdminData = { ...LIVE, settings: EMPTY_SETTINGS, settingsChanges: [], services: [] }

const EMPTY = [
  { value: "home", label: "Home" },
  { value: "schedule", label: "Schedule" },
  { value: "requests", label: "Requests" },
  { value: "quotes", label: "Quotes" },
  { value: "invoices", label: "Invoices" },
  { value: "jobs", label: "Jobs" },
  { value: "customer", label: "A customer with nothing yet" },
  { value: "reports", label: "Reports" },
  { value: "settings", label: "Settings" },
  { value: "failed", label: "A page that could not load" },
  { value: "notFound", label: "An address that is not a page" },
  { value: "noJob", label: "A job that is not there" },
  { value: "loading", label: "A page loading" },
] as const
type EmptyKey = (typeof EMPTY)[number]["value"]

/** Each list with no rows, and a customer page before any job. */
export function EmptyView() {
  const [which, setWhich] = useState<EmptyKey>("requests")
  return (
    <div data-slot="walk-empty" className="space-y-4">
      <PageHeader title="Empty and error states" />
      <p className="text-sm text-muted-foreground">Prototype only: each screen as it reads with nothing in it, and the pages for an error, an unknown address and a page loading.</p>
      <Chips label="Empty screen" value={which} onChange={(v) => setWhich(v as EmptyKey)} options={EMPTY.map((e) => ({ value: e.value, label: e.label }))} />
      <div key={which} className="pointer-events-none select-none" aria-label="Empty screen, not clickable">
        {which === "home" && <HomeScreen data={{ ...NO_DATA, settings: LIVE.settings }} today={LIVE_TODAY} />}
        {which === "schedule" && <ScheduleScreen data={{ ...LIVE, visits: [] }} today={LIVE_TODAY} />}
        {which === "reports" && <ReportsScreen data={NO_DATA} today={LIVE_TODAY} />}
        {which === "settings" && <SettingsScreen data={NOTHING_SET} today={LIVE_TODAY} />}
        {which === "failed" && <AdminErrorState kind="error" onRetry={() => undefined} />}
        {which === "notFound" && <AdminErrorState kind="not-found" />}
        {which === "noJob" && <RecordNotFound section="jobs" />}
        {which === "loading" && <RecordPageLoading />}
        {which === "requests" && <RequestsList requests={[]} now={REQUESTS_NOW} onOpen={() => undefined} />}
        {which === "quotes" && <QuotesList quotes={[]} now={QUOTES_NOW} onNewQuote={() => undefined} />}
        {which === "invoices" && <InvoicesPage rows={[]} />}
        {which === "jobs" && <JobsScreen data={{ ...jobsData, jobs: [], visits: [], passes: [] }} today={JOBS_TODAY} />}
        {which === "customer" && <CustomerPage customer={customerPageOf("nothing-yet")} unbuilt />}
      </div>
    </div>
  )
}
