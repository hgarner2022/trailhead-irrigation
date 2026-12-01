"use client"

import { useState } from "react"
import { BookJobSheet, FieldHeader, FieldSheet, HeaderButtons, NewCustomerSheet, QuickCreate, QuoteSheet, type CreateKind, type NewCustomerValue, type QuoteLine } from "@/components/blocks/field"
import { PhoneList } from "@/components/blocks/PhoneList"
import { NO_PICK, type DayTimePick } from "@/lib/booking/day-time"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { money } from "@/lib/admin/format"
import { myDay, myWeek, type FieldStop } from "./field-model"
import { settledWords } from "./field-pay"
import { CUSTOMERS, QUOTE_CUSTOMERS, INBOX, JOBS, JOB_FILTERS, OFFERS, PEOPLE, PRICE, SERVICES } from "./field-app-fixture"
import { AREAS, HISTORY } from "./field-fixture"
import { QuoteFlowScreen } from "./QuoteFlowScreen"
import { AtVisitScreen } from "./AtVisitScreen"
import { fieldActions } from "./field-actions"
import { FieldShell } from "./FieldShell"
import { InboxScreen } from "./InboxScreen"
import { MyDayScreen } from "./MyDayScreen"
import { MyWeekScreen } from "./MyWeekScreen"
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
type Screen = { at: "quote" } | { at: "tab"; tab: Tab } | { at: "visit"; id: string } | { at: "paid"; id: string } | { at: "customer"; id: string; from?: string } | { at: "job"; id: string; from?: string } | { at: "office"; section: AdminSection } | { at: "inbox" }

export interface FieldAppProps {
  stops: FieldStop[]
  day: string
  now: number
  photos?: PhotoItem[]
  addPhoto?: (file: File) => Promise<AddPhotoResult>
  role?: "tech" | "admin"
  /** the signed-in person's first name: who is coming, in On my way's text ("Tech" for Tech Two, "Ryan" for the admin) */
  who?: string
  /** where the walk starts; `day` and `week` are the walkthrough's older names for the two first tabs */
  start?: Screen | { at: "day" } | { at: "week" }
  /** open a sheet at the start (a story) */
  startSheet?: CreateKind | "menu"
  /** a customer already chosen when a sheet opens (a story) */
  startCustomer?: string
}

const ok = async () => ({ ok: true as const })

export function FieldApp({ stops: initial, day, now, photos = [], addPhoto, role = "tech", who = role === "admin" ? "Ryan" : "Tech", start = { at: "tab", tab: "day" }, startSheet, startCustomer }: FieldAppProps) {
  const [stops, setStops] = useState(initial)
  const [screen, setScreen] = useState<Screen>(start.at === "day" ? { at: "tab", tab: "day" } : start.at === "week" ? { at: "tab", tab: "schedule" } : (start as Screen))
  const [sent, setSent] = useState<string[]>([])
  const [notice, setNotice] = useState("")
  const [sheet, setSheet] = useState<CreateKind | "menu" | null>(startSheet ?? null)
  const [hiddenIds, setHidden] = useState<string[]>(role === "admin" ? ["person_truck-2"] : [])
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
  // a visit the walk opens directly is already underway: its bar says Mark done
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
  const whoDays = hiddenIds.includes("person_truck-2") ? myWeek([], day) : myWeek(stops, day)
  const nav = { onCreate: () => setSheet("menu") }
  const find1 = (name: string) => name.split(" ")[0]

  const sheets = (
    <>
      <FieldSheet open={sheet === "menu"} onOpenChange={(o) => !o && setSheet(null)} title="Create">
        <QuickCreate onPick={(k) => (k === "quote" ? (setSheet(null), setScreen({ at: "quote" })) : setSheet(k))} />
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
    if (screen.at === "inbox") return <InboxScreen items={INBOX} onBack={() => tab("day")} />
    if (screen.at === "customer")
      return (
        <Frame back={screen.from ? "Visit" : "Customers"} onBack={() => (screen.from ? open(screen.from) : tab("customers"))}>
          <CustomerPage customer={customerPageOf("pass-holder")} tech={role === "tech"} />
        </Frame>
      )
    if (screen.at === "job")
      return (
        <Frame back={screen.from ? "Visit" : "Jobs"} onBack={() => (screen.from ? open(screen.from) : tab("jobs"))}>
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
          who={who}
          today={day}
          people={PEOPLE}
          history={HISTORY[stop.id]}
          photos={photos.filter((p) => p.visitId === stop.id)}
          onMyWaySent={sent.includes(stop.id)}
          initialPhase={stop.id === direct ? "working" : undefined}
          onBack={() => tab("day")}
          actions={fieldActions({ stop, update: (over) => update(stop.id, over), drop: () => (setStops((all) => all.filter((s) => s.id !== stop.id)), tab("day")) })}
          onMyWay={async (notify) => (console.info("on my way", stop.id, notify ? "text" : "quiet"), setSent((s) => [...s, stop.id]), { ok: true as const })}
          onMarkDone={() => setScreen({ at: "paid", id: stop.id })}
          onCollect={() => setScreen({ at: "paid", id: stop.id })}
          onPrice={(price) => update(stop.id, { price })}
          onOpenCustomer={() => setScreen({ at: "customer", id: stop.id, from: stop.id })}
          onOpenJob={() => setScreen({ at: "job", id: stop.id, from: stop.id })}
          onNotDone={async (reason, note) => (console.info("not done", stop.id, reason, note ?? ""), { ok: true as const })}
          onMoveNotDone={async (pick, notify) => (console.info("move after not done", stop.id, pick, notify ? "text" : "quiet"), setStops((all) => all.filter((s) => s.id !== stop.id)), tab("day"), { ok: true as const })}
          onLaterNotDone={() => (console.info("not done, later", stop.id), setStops((all) => all.filter((s) => s.id !== stop.id)), tab("day"))}
          offers={OFFERS}
          onAddPhoto={addPhoto}
          onNote={ok}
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
          onPay={async (choice, reference, opts) => {
            console.info("paid", stop.id, choice, reference ?? "", opts ?? {})
            const words = settledWords(choice, stop.firstName)
            const partial = opts?.amount !== undefined && opts.amount < stop.price
            update(stop.id, partial ? { money: "owed", moneyWord: `${money(stop.price - opts!.amount!)} unpaid` } : { money: choice === "invoice" ? "bill-sent" : "paid", moneyWord: words?.title ?? "" })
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
    if (screen.tab === "schedule") return <MyWeekScreen areas={AREAS} days={whoDays} onOpen={open} {...nav} {...(role === "admin" ? { people: PEOPLE, hidden: hiddenIds, me: "me", onToggle: (id: string) => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id])), onSet: setHidden } : {})} />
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
    return <MyDayScreen areas={AREAS} day={today} now={now} sent={sent} notice={notice || undefined} onOpen={open} who={who} onMyWay={async (id, notify) => (console.info("on my way", id, notify === false ? "quiet" : "text"), setSent((s) => [...s, id]), { ok: true as const })} {...nav} />
  })()

  const current: AdminSection = screen.at === "office" ? screen.section : screen.at === "tab" ? ({ day: "home", schedule: "schedule", customers: "customers", jobs: "jobs" } as const)[screen.tab] : screen.at === "customer" ? "customers" : screen.at === "job" ? "jobs" : "home"
  const onNavigate = (id: AdminSection) => (id === "home" ? tab("day") : id === "schedule" || id === "customers" || id === "jobs" ? tab(id === "schedule" ? "schedule" : id === "customers" ? "customers" : "jobs") : setScreen({ at: "office", section: id }))
  return (
    <DesignShell current={current} mine onNavigate={onNavigate}>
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
