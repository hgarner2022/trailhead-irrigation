"use client"

import { useMemo, useState } from "react"
import { CloudOff } from "lucide-react"
import { BookJobSheet, FieldEmpty, FieldHeader, FieldSheet, HeaderButtons, NewCustomerSheet, OutboxBanner, QuickCreate, QuoteSheet, type CreateKind, type NewCustomerValue, type QuoteLine } from "@/components/blocks/field"
import { PhoneList } from "@/components/blocks/PhoneList"
import { NO_PICK, type DayTimePick } from "@/lib/booking/day-time"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { money } from "@/lib/admin/format"
import { myDay, type FieldStop } from "./field-model"
import { settledWords } from "./field-pay"
import { CUSTOMERS, QUOTE_CUSTOMERS, JOBS, JOB_FILTERS, OFFERS, PEOPLE, PRICE, SERVICES } from "./field-app-fixture"
import { AREAS } from "./field-fixture"
import { QuoteFlowScreen } from "./QuoteFlowScreen"
import { AtVisitScreen } from "./AtVisitScreen"
import { FieldShell } from "./FieldShell"
import { FieldNeeds } from "./FieldNeeds"
import { FieldSchedule } from "./FieldSchedule"
import { MyDayScreen } from "./MyDayScreen"
import { fieldStore, fieldWorld, jobOfStop, stopIdOf } from "./field-schedule-world"
import { needsOf } from "./field-needs"
import { NEW_CUSTOMER_ID, searchField } from "./field-search"
import { useFieldWrites } from "./use-field-writes"
import { refusedOf, waitingOf, type OutboxEntry } from "./field-outbox"
import { PaidScreen } from "./PaidScreen"
import type { AdminSection } from "@/components/blocks/AdminShell"
import { DesignShell } from "../design/DesignShell"
import { CustomerPage } from "../design/CustomerPage"
import { customerPageOf } from "../design/customer-fixtures"
import { JobPageVisit } from "../design/JobPageVisit"
import { InvoicesPage } from "../design/InvoicesPage"
import { INVOICE_ROWS } from "../design/invoice-fixtures"
import { QuotesList } from "../design/quotes/QuotesList"
import { ALL_QUOTE_FIXTURES } from "../design/quotes/quote-fixtures"
import { QUOTES_NOW } from "../design/quotes/quote-model"
import { RequestsList } from "../design/requests/RequestsList"
import { REQUEST_FIXTURES, REQUESTS_NOW } from "../design/requests/request-model"
import { Button } from "@/components/ui/button"

// The tech's whole app, clickable, on fixtures (Storybook only; nothing is sent and nothing is saved). Four tabs (My day, Schedule, Customers, More) and "+" in the header for quick create (Book a job, Send a quote, New customer),
// each a bottom sheet. From My day: On my way (confirmed once), Mark done, then "How is this paid?"; once paid the next visit is one press away. `role` is Hannah's rule of Dec 1 2026: a tech sees their own schedule only;
// an admin has the People menu on the Schedule. Every press is a state change here and a console line.

type Tab = "day" | "schedule" | "customers" | "jobs"
// one shell: the bar is the office's own (`AdminTabBar` with My day in Home's place, More the office's More sheet with counts); every row opens the office's real page inside it
type Screen = { at: "quote" } | { at: "tab"; tab: Tab } | { at: "visit"; id: string } | { at: "paid"; id: string } | { at: "customer"; id: string } | { at: "job"; id: string } | { at: "office"; section: AdminSection }

export interface FieldAppProps {
  stops: FieldStop[]
  day: string
  now: number
  photos?: PhotoItem[]
  addPhoto?: (file: File) => Promise<AddPhotoResult>
  role?: "tech" | "admin"
  /** where the walk starts; `day` and `week` are the walkthrough's older names for the two first tabs */
  start?: Screen | { at: "day" } | { at: "week" }
  /** open a sheet at the start (a story) */
  startSheet?: CreateKind | "menu"
  /** a customer already chosen when a sheet opens (a story) */
  startCustomer?: string
  /** no signal (a story holds it; the app reads the phone's own) */
  offline?: boolean
  /** how a waiting write is sent when there is signal; each answers the API's words on a refusal (a story) */
  sendWaiting?: (entry: OutboxEntry) => Promise<{ ok: true } | { ok: false; message?: string; gone?: boolean }>
}

const ok = async () => ({ ok: true as const })

export function FieldApp({ stops: initial, day, now, photos = [], addPhoto, role = "tech", start = { at: "tab", tab: "day" }, startSheet, startCustomer, offline, sendWaiting }: FieldAppProps) {
  const [stops, setStops] = useState(initial)
  const [screen, setScreen] = useState<Screen>(start.at === "day" ? { at: "tab", tab: "day" } : start.at === "week" ? { at: "tab", tab: "schedule" } : (start as Screen))
  const [sent, setSent] = useState<string[]>([])
  const [notice, setNotice] = useState("")
  const [sheet, setSheet] = useState<CreateKind | "menu" | null>(startSheet ?? null)
  const [query, setQuery] = useState("")
  const [stage, setStage] = useState<string[]>([])
  const [custQuery, setCustQuery] = useState("")
  const [customerId, setCustomerId] = useState<string | undefined>(startCustomer)
  const [service, setService] = useState("turn-on")
  const [zones, setZones] = useState("8")
  const [bookWho, setBookWho] = useState("me")
  const [bookNotes, setBookNotes] = useState("")
  const [pick, setPick] = useState<DayTimePick>(NO_PICK)
  const [fresh, setFresh] = useState<NewCustomerValue>({ name: "", mobile: "", street: "" })
  // the office phone Schedule over this person's own visits; an admin's also holds the team
  const world = useMemo(() => fieldWorld({ stops: initial, me: role === "admin" ? PEOPLE[0]! : PEOPLE[1]!, ...(role === "admin" ? { team: [{ person: PEOPLE[1]!, stops: initial }] } : {}), today: day, nowMinutes: now }), [initial, role, day, now])
  const store = useMemo(() => fieldStore(world), [world])
  const writes = useFieldWrites({ offline, run: sendWaiting ?? (async (e) => (console.info("sent", e.kind, e.visitId, e.key), { ok: true as const })) })
  // a visit opens directly is already underway: its bar says Mark done
  const direct = start.at === "visit" ? start.id : undefined
  const today = myDay(stops, day)
  const find = (id: string) => stops.find((s) => s.id === id)!
  const update = (id: string, over: Partial<FieldStop>) => setStops((all) => all.map((s) => (s.id === id ? { ...s, ...over } : s)))
  const tab = (t: Tab) => setScreen({ at: "tab", tab: t })
  const open = (id: string) => (setNotice(""), setScreen({ at: "visit", id }))
  const customer = CUSTOMERS.find((c) => c.id === customerId)
  const results = CUSTOMERS.filter((c) => `${c.name} ${c.line}`.toLowerCase().includes(custQuery.trim().toLowerCase()))
  const base = PRICE[service] ?? 0
  const closeSheet = () => (setSheet(null), setPick(NO_PICK), setCustomerId(undefined), setCustQuery(""))
  const openRecord = (kind: string, id: string) => (kind === "visit" ? open(id) : kind === "job" ? setScreen({ at: "job", id }) : setScreen({ at: "customer", id }))
  // the instant the Needs action times are measured from: today at the phone's minutes, Mountain (UTC minus 7)
  const nowIso = `${day}T${String(Math.floor(now / 60) + 7).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}:00Z`
  const nav = { onCreate: () => setSheet("menu") }
  const find1 = (name: string) => name.split(" ")[0]

  const sheets = (
    <>
      <FieldSheet open={sheet === "menu"} onOpenChange={(o) => !o && setSheet(null)} title="Create">
        {!writes.online ? <FieldEmpty icon={CloudOff} title="No signal." /> : <QuickCreate onPick={(k) => (k === "quote" ? (setSheet(null), setScreen({ at: "quote" })) : setSheet(k))} />}
      </FieldSheet>
      <FieldSheet
        open={sheet === "book"}
        onOpenChange={(o) => !o && closeSheet()}
        title="Book a job"
        primary={{ label: customer ? `Book and text ${find1(customer.name)}` : "Book and text", disabled: !customer || !pick.day, onClick: () => (console.info("book", customerId, service, pick), closeSheet()) }}
      >
        <BookJobSheet query={custQuery} onQuery={setCustQuery} results={results} customer={customer} onCustomer={setCustomerId} onClearCustomer={() => setCustomerId(undefined)} services={SERVICES} service={service} onService={setService} offers={OFFERS} day={pick} onDay={setPick} onNewCustomer={() => setSheet("customer")} zones={zones} onZones={setZones} who={{ value: bookWho, options: PEOPLE.map((p) => ({ id: p.id, name: p.name })), onChange: setBookWho }} notes={bookNotes} onNotes={setBookNotes} />
      </FieldSheet>
      <FieldSheet open={sheet === "customer"} onOpenChange={(o) => !o && closeSheet()} title="New customer" primary={{ label: "Add customer", disabled: !fresh.name.trim() || !fresh.mobile.trim() || !fresh.street.trim(), onClick: closeSheet }}>
        <NewCustomerSheet value={fresh} onChange={setFresh} />
      </FieldSheet>
    </>
  )

  const screenEl = (() => {
    if (screen.at === "quote") return <QuoteFlowScreen customers={QUOTE_CUSTOMERS} onClose={() => tab("day")} />
    if (screen.at === "customer")
      return (
        <Frame back="Customers" onBack={() => tab("customers")}>
          <CustomerPage customer={customerPageOf("pass-holder")} tech={role === "tech"} />
        </Frame>
      )
    if (screen.at === "job")
      return (
        <Frame back="Jobs" onBack={() => tab("jobs")}>
          <JobPageVisit start="today" />
        </Frame>
      )
    if (screen.at === "office") return <Office section={screen.section} />
    if (screen.at === "visit") {
      const stop = find(screen.id)
      return (
        <AtVisitScreen
          key={stop.id}
          stop={stop}
          photos={photos.filter((p) => p.visitId === stop.id)}
          onMyWaySent={sent.includes(stop.id)}
          initialPhase={stop.id === direct ? "working" : undefined}
          onBack={() => tab("day")}
          onMyWay={async () => { const no = writes.needSignal(); return no ? { ok: false as const, message: no } : (console.info("on my way", stop.id), setSent((s) => [...s, stop.id]), { ok: true as const }) }}
          onMarkDone={() => (console.info("mark done", stop.id), writes.markDone(stop.id), update(stop.id, { done: true }), store.dispatch({ type: "mark-done", id: stop.id }), setScreen({ at: "paid", id: stop.id }))}
          onNotDone={async (reason, note) => (console.info("not done", stop.id, reason, note ?? ""), { ok: true as const })}
          onMoveNotDone={async (pick, notify) => (console.info("move after not done", stop.id, pick, notify ? "text" : "quiet"), setStops((all) => all.filter((s) => s.id !== stop.id)), tab("day"), { ok: true as const })}
          onLaterNotDone={() => (console.info("not done, later", stop.id), store.dispatch({ type: "add-unscheduled", job: jobOfStop(stop, day) }), store.dispatch({ type: "dismiss-toast" }), setStops((all) => all.filter((s) => s.id !== stop.id)), tab("day"))}
          offers={OFFERS}
          onAddPhoto={(file) => writes.photo(stop.id, file, addPhoto)}
          onNote={(text) => writes.note(stop.id, text)}
        />
      )
    }
    if (screen.at === "paid") {
      const stop = find(screen.id)
      const next = myDay(stops, day).next
      return (
        <PaidScreen
          key={stop.id}
          stop={stop}
          next={next}
          onPay={async (choice, reference) => {
            const no = writes.needSignal()
            if (no) return { ok: false as const, message: no }
            console.info("paid", stop.id, choice, reference ?? "")
            const words = settledWords(choice, stop.firstName)
            update(stop.id, { money: choice === "invoice" ? "bill-sent" : "paid", moneyWord: words?.title ?? "" })
            setNotice(words ? `${words.title}. ${words.line}` : "")
            return { ok: true as const }
          }}
          onLater={() => (update(stop.id, { money: "owed", moneyWord: "Unpaid" }), tab("day"))}
          onNext={() => next && open(next.id)}
          onClose={() => tab("day")}
        />
      )
    }
    if (screen.at !== "tab") return null
    if (screen.tab === "schedule") return <FieldSchedule world={world} store={store} me={role === "admin" ? world.people[0]!.id : undefined} onOpenVisit={open} onCreate={nav.onCreate} day={day} toastSeconds={0} />
    if (screen.tab === "customers") {
      const rows = CUSTOMERS.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase())).map((c) => ({ id: c.id, title: c.name, line: c.line.split(" · ")[1] }))
      return (
        <FieldShell header={<FieldHeader title="Customers" door={<HeaderButtons onCreate={nav.onCreate} />} />}>
          <PhoneList rows={rows} query={query} onQuery={setQuery} placeholder="Search customers" emptyTitle="No customers match." onOpen={(id) => setScreen({ at: "customer", id })} />
        </FieldShell>
      )
    }
    if (screen.tab === "jobs") {
      const rows = JOBS.filter((j) => (stage.length === 0 || stage.includes(j.filters.stage!)) && `${j.title} ${j.line}`.toLowerCase().includes(query.trim().toLowerCase()))
      return (
        <FieldShell header={<FieldHeader title="Jobs" door={<HeaderButtons onCreate={nav.onCreate} />} />}>
          <PhoneList rows={rows} query={query} onQuery={setQuery} placeholder="Search jobs" filters={JOB_FILTERS.map((f) => ({ ...f, value: stage }))} onFilter={(_, v) => setStage(v)} emptyTitle="No jobs match." onOpen={(id) => setScreen({ at: "job", id })} />
        </FieldShell>
      )
    }
    return <MyDayScreen areas={AREAS} day={today} now={now} sent={sent} notice={notice || undefined} needs={<FieldNeeds items={needsOf(stops, now, day)} now={nowIso} onOpen={openRecord} />} onOpen={open} onMyWay={async (id) => (console.info("on my way", id), setSent((s) => [...s, id]), { ok: true as const })} {...nav} />
  })()

  const label = (e: OutboxEntry) => `${e.kind === "mark-done" ? "Mark done" : e.kind === "note" ? "Note" : "Photo"}, ${stops.find((x) => x.id === e.visitId)?.street ?? ""}`
  const waiting = waitingOf(writes.state).map((e) => ({ key: e.key, label: label(e) }))
  const refused = refusedOf(writes.state).map((e) => ({ key: e.key, label: label(e), refusal: e.refusal }))
  const current: AdminSection = screen.at === "office" ? screen.section : screen.at === "tab" ? ({ day: "home", schedule: "schedule", customers: "customers", jobs: "jobs" } as const)[screen.tab] : screen.at === "customer" ? "customers" : screen.at === "job" ? "jobs" : "home"
  const onNavigate = (id: AdminSection) => (id === "home" ? tab("day") : id === "schedule" || id === "customers" || id === "jobs" ? tab(id === "schedule" ? "schedule" : id === "customers" ? "customers" : "jobs") : setScreen({ at: "office", section: id }))
  return (
    <DesignShell
      current={current}
      mine
      onNavigate={onNavigate}
      onSearch={async (q) => searchField({ customers: CUSTOMERS, jobs: JOBS, stops }, q)}
      onOpenHit={(hit) => (hit.id === NEW_CUSTOMER_ID ? setSheet("customer") : hit.kind === "visit" ? open(stopIdOf(hit.id)) : hit.kind === "job" ? setScreen({ at: "job", id: hit.id }) : setScreen({ at: "customer", id: hit.id }))}
    >
      <OutboxBanner online={writes.online} waiting={waiting} refused={refused} onRetry={writes.retry} onRemove={writes.remove} className="-mx-4 mb-3" />
      {screenEl}
      {sheets}
    </DesignShell>
  )
}

/** A record the office already has a page for, opened inside the field's one shell with a way back to its list. */
function Frame({ back, onBack, children }: { back: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <div data-slot="field-record">
      <Button variant="ghost" size="touch" className="-ml-3 mb-2 text-navy" onClick={onBack}>
        ‹ {back}
      </Button>
      {children}
    </div>
  )
}

/** The office's lists that More opens: the same pages, in the same shell. */
function Office({ section }: { section: AdminSection }) {
  if (section === "quotes") return <QuotesList quotes={ALL_QUOTE_FIXTURES} now={QUOTES_NOW} onNewQuote={() => undefined} onRemind={() => undefined} />
  if (section === "invoices") return <InvoicesPage rows={INVOICE_ROWS} />
  if (section === "requests") return <RequestsList requests={REQUEST_FIXTURES} now={REQUESTS_NOW} onOpen={() => undefined} />
  return <p className="type-admin-body text-foreground">Open the office.</p>
}
