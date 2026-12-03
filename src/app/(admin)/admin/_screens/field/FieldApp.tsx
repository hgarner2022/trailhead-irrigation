"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import { useFieldType } from "./use-field-type"
import { type CreateKind, type NewCustomerValue } from "@/components/blocks/field"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { money } from "@/lib/admin/format"
import { firstNameOf } from "@/lib/admin/people"
import { myDay, myWeek, unscheduledStops, type FieldStop } from "./field-model"
import { canSeeCustomer, ownRows, type FieldViewer } from "./field-search"
import { jobIdOfStop, joinWorld } from "./field-world"
import { RecordNotFound } from "../design/RecordStates"
import type { SearchHit } from "@/lib/admin/search-hit"
import { settledWords } from "./field-pay"
import { PEOPLE } from "./field-app-fixture"
import { dayMoneyOf, messagePeople, needRowsFor, searchField } from "./field-app-lists"
import { FieldSheets } from "./FieldSheets"
import { CustomerStrip } from "./CustomerStrip"
import { useOfficeFold } from "./OfficeFold"
import { AREAS, HISTORY, TEAM_STOPS } from "./field-fixture"
import { canSeeQuote } from "./quote-access"
import { AtVisitScreen } from "./AtVisitScreen"
import { fieldActions } from "./field-actions"
import { MessagesScreen, MessageThreadScreen } from "./MessagesScreens"
import { ALL_MESSAGES } from "./field-fixture"
import type { Message } from "@/lib/admin/types"
import { FileText, Inbox, Receipt, Users } from "lucide-react"
import { newCount, REQUEST_FIXTURES } from "../design/requests/request-model"
import { waitingCount } from "../design/quotes/quote-list-model"
import { ALL_QUOTE_FIXTURES } from "../design/quotes/quote-fixtures"
import { pastDueCount } from "../design/invoice-search"
import { INVOICE_ROWS } from "../design/invoice-fixtures"
import { TODAY as STRIP_TODAY, WEEK } from "./DayStrip"
import { isPastWindow } from "./field-model"
import { ScheduleControls } from "./FieldAppParts"
import { stopLine, whoseOf, type Whose } from "./field-view"
import { FieldCustomersList, FieldInvoicesList, FieldQuotesList, FieldRequestsList } from "./FieldOfficeLists"
import { FieldHomeTab } from "./FieldHomeTab"
import { needSections } from "./needs-sections"
import { NotificationSettingsScreen } from "./PushScreens"
import type { PushId } from "./push-model"
import { Bell } from "lucide-react"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"
import { MyDayScreen } from "./MyDayScreen"
import { MyWeekScreen } from "./MyWeekScreen"
import { PaidScreen } from "./PaidScreen"
import { FieldAppFrame, type FieldTabId } from "@/components/blocks/field"
import { RouteScreen } from "../design/walkthrough/WalkScreens"
import { parseHref, type Route } from "../design/walkthrough/routes"
import { allRows, customerIdOf } from "../design/walkthrough/jobs-data"

// The team's whole phone app on sample data (Storybook only; nothing is sent or saved). Tabs come from one spec (`fieldTabSpec`): Ryan Home, Schedule, Jobs, Needs action, More; a tech Schedule, Needs action. See docs/plans/2026-12-02-field-app-holistic-design.md.
type Tab = "home" | "day" | "schedule" | "messages"
const FRAME_TAB: Record<Tab, FieldTabId> = { home: "home", day: "schedule", schedule: "schedule", messages: "needs" }
type Screen = { at: "notifications" } | { at: "thread"; id: string; from?: string } | { at: "tab"; tab: Tab } | { at: "visit"; id: string } | { at: "paid"; id: string } | { at: "office"; route: Route }

export interface FieldAppProps {
  stops: FieldStop[]
  day: string
  now: number
  photos?: PhotoItem[]
  addPhoto?: (file: File) => Promise<AddPhotoResult>
  role?: "tech" | "admin"
  /** the signed-in person's first name: who is coming, in On my way's text (the first name of the person the visits belong to when left out) */
  who?: string
  /** where the walk starts; `day` and `week` are the walkthrough's older names for the two first tabs */
  start?: Screen | { at: "day" } | { at: "week" }
  /** open a sheet at the start (a story) */
  startSheet?: CreateKind | "menu"
  /** a customer already chosen when a sheet opens (a story) */
  startCustomer?: string
  /** the customers this person has visits with: their quotes are theirs to see, with the ones they made (a tech sees only their own work) */
  quoteCustomerIds?: readonly string[]
  /** no signal (a story): On my way waits to send, the banner counts what waits, nothing says sent or paid before it is */
  offline?: boolean
  /** the other people's days Ryan reads through the team line (ids start `t-`); Aaron's day when Ryan's own stops are the app's */
  team?: FieldStop[]
  /** the search box starts open with this in it (a story) */
  startSearch?: string
}

const ok = async () => ({ ok: true as const })

export function FieldApp({ stops: initial, day, now, photos = [], addPhoto, role = "tech", who: whoProp, start = role === "admin" ? { at: "tab", tab: "home" } : { at: "tab", tab: "day" }, startSheet, startCustomer, quoteCustomerIds = [], startSearch, offline = false, team }: FieldAppProps) {
  useFieldType()
  const teamStart = team ?? (role === "admin" && initial[0]?.visit?.personId !== "person_truck-2" ? TEAM_STOPS : [])
  const [teamIds] = useState(() => new Set(teamStart.map((t) => t.id)))
  const [stops, setStops] = useState<FieldStop[]>(() => [...initial, ...teamStart])
  const [mineIds] = useState(() => joinWorld(initial, day))
  const viewer: FieldViewer = useMemo(() => ({ role, me: "me", customerIds: [...mineIds, ...quoteCustomerIds] }), [role, mineIds, quoteCustomerIds])
  const who = whoProp ?? (role === "admin" ? "Ryan" : firstNameOf(initial[0]?.visit?.personName) ?? "Ryan")
  const [screen, setScreen] = useState<Screen>(start.at === "day" ? { at: "tab", tab: "day" } : start.at === "week" ? { at: "tab", tab: "schedule" } : (start as Screen))
  const recordRef = useRef<HTMLDivElement>(null)
  const [queued, setQueued] = useState<string[]>([])
  const wait = offline ? { waiting: 2 + queued.length } : undefined
  const [placing, setPlacing] = useState<string | null>(null)
  const [sent, setSent] = useState<string[]>([])
  const [needFilter, setNeedFilter] = useState<string | undefined>(undefined)
  const [notice, setNotice] = useState("")
  const [sheet, setSheet] = useState<CreateKind | "menu" | null>(startSheet ?? null)
  const teamOwner = role === "admin" && initial[0]?.visit?.personId !== "person_truck-2" ? "person_truck-2" : "me"
  const [hiddenIds, setHidden] = useState<string[]>(() => (role === "admin" && team !== undefined ? [] : role === "admin" && teamStart.length ? [teamOwner] : []))
  const [pushOff, setPushOff] = useState<PushId[]>([])
  const [messages, setMessages] = useState<Message[]>(ALL_MESSAGES)
  const [people] = useState(messagePeople)
  const [customerId, setCustomerId] = useState<string | undefined>(startCustomer)
  const [fresh, setFresh] = useState<NewCustomerValue>({ name: "", mobile: "", street: "" })
  const direct = start.at === "visit" ? start.id : undefined
  const mineStops = stops.filter((s) => !teamIds.has(s.id))
  const teamStops = stops.filter((s) => teamIds.has(s.id))
  const teamName = teamStops[0]?.visit?.personName ?? "Aaron Lee"
  const ownerId0 = role === "admin" && initial[0]?.visit?.personId !== "person_truck-2" ? "me" : "person_truck-2"
  const shownStops = role === "admin" ? [...(hiddenIds.includes(ownerId0) ? [] : mineStops), ...(hiddenIds.includes(ownerId0 === "me" ? "person_truck-2" : "me") ? [] : teamStops)] : mineStops
  const shownPeople = role === "admin" ? PEOPLE.filter((p) => !hiddenIds.includes(p.id)) : []
  const multi = shownPeople.length > 1
  const personOf = (s: FieldStop) => (teamIds.has(s.id) ? (ownerId0 === "me" ? "person_truck-2" : "me") : ownerId0)
  const whose: Whose | undefined = multi ? whoseOf(stops, PEOPLE, personOf) : undefined
  const today = myDay(shownStops, day, multi ? { mixed: true, mine: (s) => personOf(s) === "me" } : {})
  const find = (id: string) => stops.find((s) => s.id === id)
  const update = (id: string, over: Partial<FieldStop>) => setStops((all) => all.map((s) => (s.id === id ? { ...s, ...over } : s)))
  const [picked, setPicked] = useState<string>(start.at === "week" || (start.at === "tab" && (start as { tab: Tab }).tab === "schedule") ? WEEK : STRIP_TODAY)
  const tab = (t: Tab) => (t !== "messages" && t !== "home" && setPicked(t === "schedule" ? WEEK : STRIP_TODAY), setScreen({ at: "tab", tab: t === "schedule" ? "day" : t }))
  const open = (id: string) => (setNotice(""), setScreen({ at: "visit", id }))
  const closeSheet = () => (setSheet(null), setCustomerId(undefined))
  const stopsOwner = role === "admin" && initial[0]?.visit?.personId !== "person_truck-2" ? "me" : "person_truck-2"
  const whoDays = myWeek(shownStops, day, 7, multi)
  const waiting = unscheduledStops(shownStops)

  const go = (r: Route): void => {
    const stop = r.screen === "job" ? stops.find((s) => jobIdOfStop(s) === r.id) : undefined
    if (stop) return open(stop.id)
    setScreen({ at: "office", route: r })
  }
  const jobCustomer = (jobId: string) => { const r = allRows().find((x) => x.id === jobId); return r ? customerIdOf(r.name) : undefined }
  const jobRows = () => ownRows(allRows(), (r) => customerIdOf(r.name), viewer)
  const notMine = (route: Route) => role === "tech" && ((route.screen === "customer" && !canSeeCustomer(route.id ?? "", viewer)) || (route.screen === "job" && !jobRows().some((r) => r.id === route.id)))
  const sheets = <FieldSheets sheet={sheet} setSheet={setSheet} closeSheet={closeSheet} customerId={customerId} stop={screen.at === "visit" || screen.at === "paid" ? find(screen.id) : undefined} role={role} viewer={viewer} fresh={fresh} setFresh={setFresh} placing={placing && find(placing) ? find(placing)! : undefined} stopPlaced={(d) => (update(placing!, { day: d, notDone: undefined }), setPlacing(null), tab("day"))} onClosePlace={() => setPlacing(null)} day={day} onOpenJob={(id) => go({ screen: "job", id })} onQuoteCreated={(id) => setScreen({ at: "office", route: { screen: "quote", id } })} />
  useOfficeFold(recordRef, screen.at === "office")
  const office = (route: Route) => {
    const gated = route.screen === "reports" || route.screen === "settings"
    const open1 = (screen: Route["screen"]) => (id: string) => go({ screen, id } as Route)
    if (role === "admin" && !("id" in route && route.id)) {
      if (route.screen === "quotes") return <FieldQuotesList onOpen={open1("quote")} />
      if (route.screen === "invoices") return <FieldInvoicesList onOpen={open1("invoice")} />
      if (route.screen === "requests") return <FieldRequestsList onOpen={open1("request")} />
      if (route.screen === "customers") return <FieldCustomersList onOpen={open1("customer")} />
    }
    return (
      <div
        ref={recordRef}
        data-slot="field-record"
        className="[&_article]:mx-[-1rem] [&_article]:w-[calc(100%+2rem)] [&_article]:mt-[-0.75rem] [&_article]:max-w-none"
        onClickCapture={(e) => {
          // the office's own links (a job title, a customer name) move inside the field's shell, as the walkthrough does
          const a = (e.target as HTMLElement).closest("a[href]")
          const to = a ? parseHref(a.getAttribute("href") ?? "") : null
          if (a && to) (e.preventDefault(), e.stopPropagation(), go(to))
        }}
      >
        {route.screen === "job" && route.id && !gated && !notMine(route) && jobCustomer(route.id) && <CustomerStrip customerId={jobCustomer(route.id)!} within={recordRef} onText={() => { const p = people.find((x) => x.customerId === jobCustomer(route.id!)); if (p) setScreen({ at: "thread", id: p.clientId }) }} />}
        {route.screen === "customer" && route.id && !gated && !notMine(route) && <CustomerStrip customerId={route.id} within={recordRef} onText={() => { const p = people.find((x) => x.customerId === route.id); if (p) setScreen({ at: "thread", id: p.clientId }) }} />}
        {/* a record's page has its own crumb to its list: one way back, never two */}
        {gated ? <AdminErrorState kind="not-found" /> : notMine(route) ? <RecordNotFound section={route.screen === "customer" ? "customers" : "jobs"} /> : <RouteScreen route={route} rows={jobRows()} canSeeCustomer={(id) => canSeeCustomer(id, viewer)} onBack={() => tab("day")} onOpenJob={(id, visit) => go(visit ? { screen: "job", id, visit } : { screen: "job", id })} onOpenCustomer={(id) => go({ screen: "customer", id })} onOpenRequest={(id) => go({ screen: "request", id })} onNew={() => setSheet("book")} onNewQuote={() => setSheet("quote")} canSeeQuote={(q) => canSeeQuote(q, viewer)} jobStates={false} />}
      </div>
    )
  }

  // Needs action on My day (the office's own block and rows; a push is one of these): an admin reads every row, a tech the rows about their own visits. A row opens its record in place.
  const needRows = needRowsFor(role, mineStops, day)
  const onOpenNeed = (href: string) => {
    const visit = new URL(href, "http://prototype.local").searchParams.get("visit")
    const to = parseHref(href)
    if (visit && find(visit)) open(visit)
    else if (to) go(to)
  }
  const owner = PEOPLE.find((x) => x.id === stopsOwner)
  const controls = <ScheduleControls day={day} picked={picked} onPick={setPicked} people={role === "admin" ? PEOPLE : undefined} hidden={hiddenIds} onHidden={setHidden} />
  // Undo on Mark done takes the stop back to the stop screen: a payment screen for a visit that is no longer done is the stop
  const shown: Screen = screen.at === "paid" && find(screen.id) && !find(screen.id)!.done ? { at: "visit", id: screen.id } : screen
  const screenEl = (() => {
    const screen = shown
    if (screen.at === "notifications") return <NotificationSettingsScreen role={role} off={pushOff} onToggle={(id, on) => setPushOff((o) => (on ? o.filter((x) => x !== id) : [...o, id]))} onBack={() => tab("day")} backLabel="Schedule" />
    if (screen.at === "thread") {
      const person = people.find((x) => x.clientId === screen.id)
      if (!person || !canSeeCustomer(person.customerId, viewer)) return <RecordNotFound section="customers" />
      const about = [...messages].reverse().find((m) => m.clientId === person.clientId && m.visitId && find(m.visitId))
      return (
        <MessageThreadScreen
          key={person.clientId}
          person={person}
          messages={messages}
          onBack={() => (screen.from && find(screen.from) ? open(screen.from) : tab("messages"))}
          backLabel={screen.from && find(screen.from) ? find(screen.from)!.street : "Needs action"}
          visitLine={about?.visitId ? stopLine(find(about.visitId)!, day) : undefined}
          onOpenCustomer={() => go({ screen: "customer", id: person.customerId })}
          onOpenVisit={about?.visitId ? () => open(about.visitId!) : undefined}
          onSend={(m) => (console.info("send message", person.clientId, m.channel), setMessages((all) => [...all, { id: `sent-${all.length + 1}`, clientId: person.clientId, channel: m.channel === "text" ? "sms" : "email", kind: "note", body: m.body, at: `${day}T19:00:00Z`, status: "sent" }]))}
        />
      )
    }
    if (screen.at === "office") return office(screen.route)
    if (screen.at === "visit") {
      const stop = find(screen.id)
      if (!stop) return <RecordNotFound section="jobs" />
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
          backLabel="Schedule"
          actions={fieldActions({ stop, update: (over) => update(stop.id, over), drop: () => (setStops((all) => all.filter((s) => s.id !== stop.id)), tab("day")), leave: () => tab("day") })}
          onNotDoneLater={() => tab("day")}
          onOpenThread={() => stop.visit?.clientId && setScreen({ at: "thread", id: stop.visit.clientId, from: stop.id })}
          onMyWay={async (notify) => (console.info("on my way", stop.id, notify ? "text" : "quiet", offline ? "queued" : "sent"), setSent((s) => [...s, stop.id]), offline && notify && setQueued((q) => [...q, stop.id]), { ok: true as const })}
          onMyWayUndo={() => (console.info("on my way undone", stop.id), setSent((s) => s.filter((x) => x !== stop.id)), setQueued((q) => q.filter((x) => x !== stop.id)))}
          offline={wait}
          canReassign={role === "admin"}
          ownedBy={teamIds.has(stop.id) ? teamName.split(" ")[0] : role === "admin" && stopsOwner !== "me" ? owner?.name.split(" ")[0] : undefined}
          onMarkDone={() => setScreen({ at: "paid", id: stop.id })}
          onCollect={() => setScreen({ at: "paid", id: stop.id })}
          onPrice={(price) => update(stop.id, { price })}
          onOpenCustomer={() => go({ screen: "customer", id: customerIdOf(stop.customer) })}
          onAddPhoto={addPhoto}
          onNewJob={() => setSheet("book")}
          onNewQuote={() => setSheet("quote")}
          onNote={ok}
        />
      )
    }
    if (screen.at === "paid") {
      const stop = find(screen.id)
      if (!stop) return <RecordNotFound section="jobs" />
      const next = myDay(stops, day).next
      return (
        <PaidScreen
          key={stop.id}
          stop={stop}
          next={next}
          onPay={async (choice, reference, opts) => {
            console.info("paid", stop.id, choice, reference ?? "", opts ?? {})
            const words = settledWords(choice, stop.firstName, stop.phone ? "text" : "email")
            const partial = opts?.amount !== undefined && opts.amount < stop.price
            update(stop.id, partial ? { money: "owed", moneyWord: `${money(stop.price - opts!.amount!)} unpaid` } : { money: choice === "invoice" ? "bill-sent" : "paid", moneyWord: words?.title ?? "" })
            setNotice(words ? `${words.title}. ${words.line}` : "")
            return { ok: true as const }
          }}
          offline={wait}
          onLater={() => (update(stop.id, { money: "owed", moneyWord: "Unpaid" }), tab("day"))}
          onNext={() => next && open(next.id)}
          onClose={() => tab("day")}
          onNewJob={() => setSheet("book")}
          onNewQuote={() => setSheet("quote")}
          backLabel="Schedule"
        />
      )
    }
    if (screen.at !== "tab") return null
    if (screen.tab === "home") return <FieldHomeTab role={role} mine={mineStops} team={teamStops} teamName={teamName} meName={PEOPLE[0]!.name} day={day} now={now} needRows={needRows} sent={sent} who={who} onOpen={open} onMyWay={async (id) => (console.info("on my way", id, offline ? "queued" : "sent"), setSent((s) => [...s, id]), offline && setQueued((q) => [...q, id]), { ok: true as const })} onMyWayUndo={(id) => setSent((s) => s.filter((x) => x !== id))} onPerson={(id) => (setHidden(PEOPLE.map((p) => p.id).filter((x) => x !== id)), tab("day"))} onEveryone={() => (setHidden([]), tab("day"))} onNeeds={(kind) => (setNeedFilter(kind), tab("messages"))} onSchedule={() => tab("day")} />
    if (screen.tab === "messages") return <MessagesScreen key={needFilter ?? "all"} initialKind={needFilter} needRows={needRows} onOpenNeed={onOpenNeed} personOf={(r) => (r.visitId ? find(r.visitId)?.visit?.personName ?? undefined : undefined)} messages={messages} people={people} viewer={viewer} onOpen={(id) => setScreen({ at: "thread", id })} />
    if (picked !== STRIP_TODAY) return <MyWeekScreen whose={whose} onPlace={setPlacing} areas={AREAS} days={picked === WEEK ? whoDays : whoDays.filter((d) => d.day === picked)} unscheduled={waiting} onOpen={open} controls={controls} />
    return <MyDayScreen whose={whose} title="Schedule" controls={controls} areas={AREAS} day={today} now={now} sent={sent} notice={notice || undefined} onText={(id) => { const c = find(id)?.visit?.clientId; if (c) setScreen({ at: "thread", id: c, from: id }) }} onOpen={open} who={who} onMyWay={async (id) => (console.info("on my way", id, offline ? "queued" : "sent"), setSent((s) => [...s, id]), offline && setQueued((q) => [...q, id]), { ok: true as const })} onMyWayUndo={(id) => (console.info("on my way undone", id), setSent((s) => s.filter((x) => x !== id)), setQueued((q) => q.filter((x) => x !== id)))} offline={wait} />
  })()

  const onSearch = useCallback((q: string) => searchField(viewer, stops, day, q), [viewer, stops, day])
  const openHit = (hit: SearchHit) => {
    if (hit.kind === "visit" && find(hit.id)) return open(hit.id)
    const to = parseHref(hit.href)
    if (to) go(to)
  }
  const OFFICE_LISTS = ["customers", "quotes", "invoices", "requests", "customer", "quote", "invoice", "request"]
  const frameTab: FieldTabId | null = screen.at === "tab" ? FRAME_TAB[screen.tab] : screen.at === "thread" ? "needs" : screen.at === "notifications" ? null : screen.at === "office" ? (screen.route.screen === "jobs" || screen.route.screen === "job" ? "jobs" : OFFICE_LISTS.includes(screen.route.screen) ? null : "schedule") : "schedule"
  const onTab = (id: FieldTabId) => (id === "home" ? tab("home") : id === "schedule" ? tab("day") : id === "needs" ? (setNeedFilter(undefined), tab("messages")) : id === "jobs" ? setScreen({ at: "office", route: { screen: "jobs" } }) : undefined)
  const notifications = { id: "notifications", label: "Notifications", icon: Bell, onSelect: () => setScreen({ at: "notifications" }) }
  const list = (id: Route["screen"], label: string, icon: typeof Users, count?: number) => ({ id, label, icon, count, onSelect: () => setScreen({ at: "office", route: { screen: id } as Route }) })
  return (
    <FieldAppFrame
      role={role}
      tab={frameTab}
      onTab={onTab}
      needs={needSections(needRows, role).reduce((n, g) => n + g.rows.length, 0)}
      onCreate={() => setSheet("menu")}
      user={{ name: who, initials: (role === "admin" ? "Ryan Garner" : (initial[0]?.visit?.personName ?? who)).split(" ").map((w) => w[0]).join("") }}
      search={{ onSearch, onOpen: openHit, action: { label: "New customer", onSelect: () => setSheet("customer") }, order: ["customer", "visit", "job", "request", "quote", "invoice"], defaultOpen: startSearch !== undefined, defaultQuery: startSearch }}
      more={role === "admin" ? { rows: [list("customers", "Customers", Users), list("quotes", "Quotes", FileText, waitingCount(ALL_QUOTE_FIXTURES)), list("invoices", "Invoices", Receipt, pastDueCount(INVOICE_ROWS)), list("requests", "Requests", Inbox, newCount(REQUEST_FIXTURES)), notifications] } : undefined}
      accountExtras={role === "tech" ? [notifications] : undefined}
    >
      {screenEl}
      {sheets}
    </FieldAppFrame>
  )
}
