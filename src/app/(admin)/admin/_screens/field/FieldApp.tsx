"use client"

import { useMemo, useState } from "react"
import { CloudOff } from "lucide-react"
import { BookJobSheet, FieldEmpty, FieldSheet, NewCustomerSheet, OutboxBanner, QuickCreate, QuoteSheet, type CreateKind, type NewCustomerValue, type QuoteLine } from "@/components/blocks/field"
import { NO_PICK, type DayTimePick } from "@/lib/booking/day-time"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { money } from "@/lib/admin/format"
import { myDay, type FieldStop } from "./field-model"
import { settledWords } from "./field-pay"
import { CUSTOMERS, QUOTE_CUSTOMERS, OFFERS, PEOPLE, PRICE, SERVICES } from "./field-app-fixture"
import { AREAS } from "./field-fixture"
import { QuoteFlowScreen } from "./QuoteFlowScreen"
import { AtVisitScreen } from "./AtVisitScreen"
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
import { RouteScreen } from "../design/walkthrough/WalkScreens"
import { parseHref, type Route } from "../design/walkthrough/routes"
import { allRows, contactOf, customerIdOf } from "../design/walkthrough/jobs-data"
import { Button } from "@/components/ui/button"

// The tech's whole app, clickable, on fixtures (Storybook only; nothing is sent and nothing is saved). Four tabs (My day, Schedule, Customers, More) and "+" in the header for quick create (Book a job, Send a quote, New customer),
// each a bottom sheet. From My day: On my way (confirmed once), Mark done, then "How is this paid?"; once paid the next visit is one press away. `role` is Hannah's rule of Dec 1 2026: a tech sees their own schedule only;
// an admin has the People menu on the Schedule. Every press is a state change here and a console line.

type Tab = "day" | "schedule" | "customers" | "jobs"
// one shell: the bar is the office's own (`AdminTabBar` with My day in Home's place, More the office's More sheet with counts); every row opens the office's real page inside it
type Screen = { at: "quote" } | { at: "tab"; tab: Tab } | { at: "visit"; id: string } | { at: "paid"; id: string } | { at: "office"; route: Route }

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
  // Needs action rows open their record in place: a visit in the field, a job or a customer on the office's own page
  const openRecord = (kind: string, id: string) => (kind === "visit" ? open(id) : kind === "job" ? setScreen({ at: "office", route: { screen: "job", id } }) : setScreen({ at: "office", route: { screen: "customer", id } }))
  // the instant the Needs action times are measured from: today at the phone's minutes, Mountain (UTC minus 7)
  const nowIso = `${day}T${String(Math.floor(now / 60) + 7).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}:00Z`
  const searchData = useMemo(() => {
    const rows = allRows()
    const seen = new Set<string>()
    const customers = rows.flatMap((r) => { const id = customerIdOf(r.name); return seen.has(id) ? [] : (seen.add(id), [{ id, name: r.name, line: `${contactOf(r.name).text} · ${r.property}` }]) })
    return { customers, jobs: rows.map((r) => ({ id: r.id, title: r.name, line: r.service, extra: r.property })) }
  }, [])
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

  // every record the office has a page for opens its REAL page, by id, from the walkthrough's world (the same rows, customers, quotes, requests and invoices): a stack so Back returns to the list
  const go = (r: Route) => setScreen({ at: "office", route: r }) as void | undefined
  const office = (route: Route) => {
    const gated = role === "tech" && (route.screen === "reports" || route.screen === "settings")
    return (
      <div
        data-slot="field-record"
        onClickCapture={(e) => {
          // the office's own links (a job title, a customer name) move inside the field's shell, as the walkthrough does
          const a = (e.target as HTMLElement).closest("a[href]")
          const to = a ? parseHref(a.getAttribute("href") ?? "") : null
          if (a && to) (e.preventDefault(), e.stopPropagation(), go(to))
        }}
      >
        {!["customers", "jobs", "quotes", "requests", "invoices", "reports", "settings"].includes(route.screen) && (
          <Button variant="ghost" size="touch" className="-ml-3 mb-2 text-navy" onClick={() => setScreen({ at: "office", route: ({ job: { screen: "jobs" }, customer: { screen: "customers" }, quote: { screen: "quotes" }, request: { screen: "requests" }, invoice: { screen: "invoices" } } as Record<string, Route>)[route.screen] ?? { screen: "jobs" } })}>
            ‹ Back
          </Button>
        )}
        {gated ? <p className="type-admin-body text-foreground">That page is not yours.</p> : <RouteScreen route={route} rows={allRows()} onBack={() => tab("day")} onOpenJob={(id, visit) => go(visit ? { screen: "job", id, visit } : { screen: "job", id })} onOpenCustomer={(id) => go({ screen: "customer", id })} onOpenRequest={(id) => go({ screen: "request", id })} onNew={() => setSheet("book")} onNewQuote={() => setScreen({ at: "quote" })} />}
      </div>
    )
  }

  const screenEl = (() => {
    if (screen.at === "quote") return <QuoteFlowScreen customers={QUOTE_CUSTOMERS} onClose={() => tab("day")} />
    if (screen.at === "office") return office(screen.route)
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
    if (screen.tab === "customers") return office({ screen: "customers" })
    if (screen.tab === "jobs") return office({ screen: "jobs" })
    return <MyDayScreen areas={AREAS} day={today} now={now} sent={sent} notice={notice || undefined} needs={<FieldNeeds items={needsOf(stops, now, day)} now={nowIso} onOpen={openRecord} />} onOpen={open} onMyWay={async (id) => (console.info("on my way", id), setSent((s) => [...s, id]), { ok: true as const })} {...nav} />
  })()

  const label = (e: OutboxEntry) => `${e.kind === "mark-done" ? "Mark done" : e.kind === "note" ? "Note" : "Photo"}, ${stops.find((x) => x.id === e.visitId)?.street ?? ""}`
  const waiting = waitingOf(writes.state).map((e) => ({ key: e.key, label: label(e) }))
  const refused = refusedOf(writes.state).map((e) => ({ key: e.key, label: label(e), refusal: e.refusal }))
  const current: AdminSection = screen.at === "office" ? (({ job: "jobs", customer: "customers", quote: "quotes", request: "requests", invoice: "invoices" } as Record<string, AdminSection>)[screen.route.screen] ?? (screen.route.screen as AdminSection)) : screen.at === "tab" ? ({ day: "home", schedule: "schedule", customers: "customers", jobs: "jobs" } as const)[screen.tab] : "home"
  const onNavigate = (id: AdminSection) => (id === "home" ? tab("day") : id === "schedule" || id === "customers" || id === "jobs" ? tab(id === "schedule" ? "schedule" : id === "customers" ? "customers" : "jobs") : setScreen({ at: "office", route: { screen: id as Route["screen"] } }))
  return (
    <DesignShell
      current={current}
      mine
      onNavigate={onNavigate}
      onSearch={async (q) => searchField({ ...searchData, stops }, q)}
      onOpenHit={(hit) => (hit.id === NEW_CUSTOMER_ID ? setSheet("customer") : hit.kind === "visit" ? open(stopIdOf(hit.id)) : go({ screen: hit.kind === "job" ? "job" : "customer", id: hit.id }))}
    >
      <OutboxBanner online={writes.online} waiting={waiting} refused={refused} onRetry={writes.retry} onRemove={writes.remove} className="-mx-4 mb-3" />
      {screenEl}
      {sheets}
    </DesignShell>
  )
}

