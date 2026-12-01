"use client"

import { useState } from "react"
import { PageHeader } from "@/components/blocks/PageHeader"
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
import { JOBS_TODAY, jobsData, quoteJobId } from "../../jobs-fixture"
import { CustomerPage } from "../CustomerPage"
import { InvoicesPage } from "../InvoicesPage"
import { customerPageOf } from "../customer-fixtures"
import { QuotesList } from "../quotes/QuotesList"
import { QUOTES_NOW } from "../quotes/quote-model"
import { RequestsList } from "../requests/RequestsList"
import { REQUESTS_NOW } from "../requests/request-model"
import { Chips } from "./WalkChips"

// What each screen shows with nothing in it (Dec 1 2026): the stories' own screens and fixtures, nothing rebuilt. Three of them are the review's empty-state stories:
// Schedule's Unscheduled list with every job placed, a job with no visits, lines or payments, and Home's groups with no visits.

const LIVE = snapshot as AdminData
const LIVE_TODAY = "2026-11-12T19:56:30Z"
const NO_DATA: AdminData = { ...LIVE, clients: [], visits: [], jobs: [], quotes: [], invoices: [], passes: [], monthTotals: [], attention: [], settingsChanges: [], messages: [] }
const NOTHING_SET: AdminData = { ...LIVE, settings: EMPTY_SETTINGS, settingsChanges: [], services: [] }
/** screens-schedule--unscheduled-empty: every visit has a day. */
const NO_TRAY: AdminData = { ...LIVE, passes: [], visits: LIVE.visits.filter((v) => v.startAt) }
/** screens-jobs--panel-nothing-yet: one job with no visit, no line and no payment. */
const BARE_JOB: AdminData = {
  ...jobsData,
  visits: jobsData.visits.filter((v) => v.jobId !== quoteJobId),
  jobs: (jobsData.jobs ?? []).map((j) => (j.id === quoteJobId ? { ...j, lines: [], payments: [], total: 0 } : j)),
}

const EMPTY = [
  { value: "home", label: "Home" },
  { value: "homeGroups", label: "Home, a group with no visits" },
  { value: "schedule", label: "Schedule" },
  { value: "scheduleTray", label: "Schedule, nothing unscheduled" },
  { value: "requests", label: "Requests" },
  { value: "quotes", label: "Quotes" },
  { value: "invoices", label: "Invoices" },
  { value: "jobs", label: "Jobs" },
  { value: "bareJob", label: "A job with no visits, lines or payments" },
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
        {which === "homeGroups" && <HomeScreen data={LIVE} today={LIVE_TODAY} />}
        {which === "schedule" && <ScheduleScreen data={{ ...LIVE, visits: [] }} today={LIVE_TODAY} />}
        {which === "scheduleTray" && <ScheduleScreen data={NO_TRAY} today={LIVE_TODAY} />}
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
        {which === "bareJob" && <JobsScreen data={BARE_JOB} today={JOBS_TODAY} defaultJobId={quoteJobId} />}
        {which === "customer" && <CustomerPage customer={customerPageOf("nothing-yet")} unbuilt />}
      </div>
    </div>
  )
}
