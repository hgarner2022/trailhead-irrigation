"use client"

import { useCallback, useMemo, useState } from "react"
import { useFieldType } from "./use-field-type"
import { FieldSheet, NewCustomerSheet, QuickCreate, type CreateKind, type NewCustomerValue } from "@/components/blocks/field"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { money } from "@/lib/admin/format"
import { firstNameOf } from "@/lib/admin/people"
import { myDay, myWeek, unscheduledStops, type FieldStop } from "./field-model"
import { canSeeCustomer, fieldHits, ownRows, type FieldViewer } from "./field-search"
import { jobIdOfStop, joinWorld } from "./field-world"
import { RecordNotFound } from "../design/RecordStates"
import { customerRows, INVOICES } from "../design/walkthrough/data"
import { searchDesign } from "../design/DesignShell"
import type { Attention } from "@/lib/admin/types"
import type { SearchHit } from "@/lib/admin/search-hit"
import { settledWords } from "./field-pay"
import { INBOX, NOT_DONE_ROW, PEOPLE } from "./field-app-fixture"
import { BookJob } from "./BookJob"
import { FieldMove } from "./FieldMove"
import { CustomerStrip } from "./CustomerStrip"
import { visitOfStop } from "./field-facts"
import { AREAS, HISTORY } from "./field-fixture"
import { FieldNewQuote } from "./FieldQuotes"
import { canSeeQuote } from "./quote-access"
import { walkQuotes } from "../design/quotes/quote-store"
import { AtVisitScreen } from "./AtVisitScreen"
import { fieldActions } from "./field-actions"
import { MessagesScreen, MessageThreadScreen } from "./MessagesScreens"
import type { MessagePerson } from "./messages-model"
import { ALL_MESSAGES, MESSAGE_CLIENTS } from "./field-fixture"
import type { Message } from "@/lib/admin/types"
import { FIELD_WITHOUT, fieldTabs } from "@/components/blocks/admin-nav"
import { TODAY as STRIP_TODAY, WEEK } from "./DayStrip"
import { isPastWindow } from "./field-model"
import { NeedsCard, ScheduleControls } from "./FieldAppParts"
import { stopLine } from "./field-view"
import { todayMoney } from "../home-model"
import { NotificationSettingsScreen } from "./PushScreens"
import type { PushId } from "./push-model"
import { Bell } from "lucide-react"
import { PUSH_SAMPLES } from "./push-fixture"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"
import { InboxScreen } from "./InboxScreen"
import { MyDayScreen } from "./MyDayScreen"
import { MyWeekScreen } from "./MyWeekScreen"
import { PaidScreen } from "./PaidScreen"
import type { AdminSection } from "@/components/blocks/AdminShell"
import { DesignShell } from "../design/DesignShell"
import { RouteScreen } from "../design/walkthrough/WalkScreens"
import { parseHref, type Route } from "../design/walkthrough/routes"
import { allRows, contactOf, customerIdOf } from "../design/walkthrough/jobs-data"

// The tech's whole app, clickable, on fixtures (Storybook only; nothing is sent and nothing is saved). Four tabs (My day, Schedule, Customers, More) and "+" in the header for quick create (Book a job, Send a quote, New customer),
// each a bottom sheet. From My day: On my way (confirmed once), Mark done, then "How is this paid?"; once paid the next visit is one press away. `role` is Hannah's rule of Dec 1 2026: a tech sees their own schedule only;
// an admin has the People menu on the Schedule. Every press is a state change here and a console line.

// The bar is ONE config (`fieldTabs(role)` in admin-nav.ts; decided Dec 2 2026): Schedule and Inbox for a tech; Schedule, Inbox, Search and More for an admin. "day" is the ONE Schedule (it opens on today;
// its day strip goes to any day), "schedule" is the same place opened on the days ahead (a story's start), "messages" is the Inbox. Nothing below assumes how many places there are or their order.
type Tab = "day" | "schedule" | "messages"
const TAB_OF: Partial<Record<AdminSection, Tab>> = { schedule: "day", messages: "messages" }
const SECTION_OF: Record<Tab, AdminSection> = { day: "schedule", schedule: "schedule", messages: "messages" }
type Screen = { at: "notifications" } | { at: "thread"; id: string; from?: string } | { at: "tab"; tab: Tab } | { at: "visit"; id: string } | { at: "paid"; id: string } | { at: "office"; route: Route } | { at: "inbox" }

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
  /** the search box starts open with this in it (a story) */
  startSearch?: string
}

const ok = async () => ({ ok: true as const })

export function FieldApp({ stops: initial, day, now, photos = [], addPhoto, role = "tech", who: whoProp, start = { at: "tab", tab: "day" }, startSheet, startCustomer, quoteCustomerIds = [], startSearch, offline = false }: FieldAppProps) {
  useFieldType()
  const [stops, setStops] = useState(initial)
  // the customers and jobs behind this person's stops are in the office's world (one set of records); a tech's lists and search hold only those
  const [mineIds] = useState(() => joinWorld(initial, day))
  const viewer: FieldViewer = useMemo(() => ({ role, me: "me", customerIds: [...mineIds, ...quoteCustomerIds] }), [role, mineIds, quoteCustomerIds])
  // the signed-in person: the first name of the person the visits are assigned to (the data's own), Ryan for the admin walk
  const who = whoProp ?? (role === "admin" ? "Ryan" : firstNameOf(initial[0]?.visit?.personName) ?? "Ryan")
  const [screen, setScreen] = useState<Screen>(start.at === "day" ? { at: "tab", tab: "day" } : start.at === "week" ? { at: "tab", tab: "schedule" } : (start as Screen))
  const [viewing, setViewing] = useState(false)
  const [queued, setQueued] = useState<string[]>([])
  const wait = offline ? { waiting: 2 + queued.length } : undefined
  const [placing, setPlacing] = useState<string | null>(null)
  const [sent, setSent] = useState<string[]>([])
  const [notice, setNotice] = useState("")
  const [sheet, setSheet] = useState<CreateKind | "menu" | null>(startSheet ?? null)
  const [hiddenIds, setHidden] = useState<string[]>([])
  const [pushOff, setPushOff] = useState<PushId[]>([])
  const [messages, setMessages] = useState<Message[]>(ALL_MESSAGES)
  const people = useMemo<MessagePerson[]>(() => MESSAGE_CLIENTS.map((c) => { const name = [c.firstName, c.lastName].filter(Boolean).join(" "); return { clientId: c.id, customerId: customerIdOf(name), name, firstName: c.firstName, street: c.address, ...(c.phone ? { phone: c.phone } : {}), ...(c.email ? { email: c.email } : {}) } }), [])
  const [customerId, setCustomerId] = useState<string | undefined>(startCustomer)
  const [fresh, setFresh] = useState<NewCustomerValue>({ name: "", mobile: "", street: "" })
  // a visit the walk opens directly is already underway: its bar says Mark done
  const direct = start.at === "visit" ? start.id : undefined
  const today = myDay(stops, day)
  const find = (id: string) => stops.find((s) => s.id === id)
  const update = (id: string, over: Partial<FieldStop>) => setStops((all) => all.map((s) => (s.id === id ? { ...s, ...over } : s)))
  // the Schedule's day: today, one of the next days, or Week (every day ahead in one list)
  const [picked, setPicked] = useState<string>(start.at === "week" || (start.at === "tab" && (start as { tab: Tab }).tab === "schedule") ? WEEK : STRIP_TODAY)
  const tab = (t: Tab) => (t !== "messages" && setPicked(t === "schedule" ? WEEK : STRIP_TODAY), setScreen({ at: "tab", tab: t === "schedule" ? "day" : t }))
  const open = (id: string) => (setNotice(""), setScreen({ at: "visit", id }))
  const closeSheet = () => (setSheet(null), setCustomerId(undefined))
  // the People menu chooses whose visits the Schedule shows; the walk's stops are one person's (the tech's, or Ryan's own)
  const stopsOwner = role === "admin" && initial[0]?.visit?.personId !== "person_truck-2" ? "me" : "person_truck-2"
  const whoDays = role === "admin" && hiddenIds.includes(stopsOwner) ? myWeek([], day) : myWeek(stops, day)
  const waiting = role === "admin" && hiddenIds.includes(stopsOwner) ? [] : unscheduledStops(stops)

  const go = (r: Route): void => {
    // a job that is one of this person's visits opens the visit itself
    const stop = r.screen === "job" ? stops.find((s) => jobIdOfStop(s) === r.id) : undefined
    if (stop) return open(stop.id)
    setScreen({ at: "office", route: r })
  }
  const jobRows = () => ownRows(allRows(), (r) => customerIdOf(r.name), viewer)
  // a record that is not this person's reads as the office's not-found page, never its facts
  const notMine = (route: Route) => role === "tech" && ((route.screen === "customer" && !canSeeCustomer(route.id ?? "", viewer)) || (route.screen === "job" && !jobRows().some((r) => r.id === route.id)))
  const sheets = (
    <>
      <FieldSheet open={sheet === "menu"} onOpenChange={(o) => !o && setSheet(null)} title="Create">
        <QuickCreate onPick={(k) => setSheet(k)} />
      </FieldSheet>
      <BookJob open={sheet === "book"} onOpenChange={(o) => !o && closeSheet()} customerId={customerId} role={role} onNewQuote={() => (closeSheet(), setSheet("quote"))} onOpenJob={(id) => (closeSheet(), go({ screen: "job", id }))} />
      <FieldNewQuote store={walkQuotes} viewer={viewer} open={sheet === "quote"} onOpenChange={(o) => !o && setSheet(null)} onCreated={(id) => (setSheet(null), setScreen({ at: "office", route: { screen: "quote", id } }))} />
      {placing && find(placing) && (
        <FieldMove key={placing} placing visit={visitOfStop(find(placing)!)} today={day} people={role === "admin" ? PEOPLE : undefined} open onOpenChange={(o) => !o && setPlacing(null)} onMoved={(d) => (update(placing, { day: d, notDone: undefined }), setPlacing(null), tab("day"))} />
      )}
      <FieldSheet open={sheet === "customer"} onOpenChange={(o) => !o && closeSheet()} title="New customer" primary={{ label: "Add customer", disabled: !fresh.name.trim() || !fresh.mobile.trim() || !fresh.street.trim(), onClick: closeSheet }}>
        <NewCustomerSheet value={fresh} onChange={setFresh} />
      </FieldSheet>
    </>
  )

  // every record the office has a page for opens its REAL page, by id, from the walkthrough's world (the same rows, customers, quotes, requests and invoices): a stack so Back returns to the list
  const office = (route: Route) => {
    // Reports and Settings are the desktop admin's (Hannah, Dec 2 2026): not in the app for anyone; a direct link says so
    const gated = route.screen === "reports" || route.screen === "settings"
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
        {route.screen === "customer" && route.id && !gated && !notMine(route) && <CustomerStrip customerId={route.id} onText={() => { const p = people.find((x) => x.customerId === route.id); if (p) setScreen({ at: "thread", id: p.clientId }) }} />}
        {/* a record's page has its own crumb to its list: one way back, never two */}
        {gated ? <AdminErrorState kind="not-found" /> : notMine(route) ? <RecordNotFound section={route.screen === "customer" ? "customers" : "jobs"} /> : <RouteScreen route={route} rows={jobRows()} canSeeCustomer={(id) => canSeeCustomer(id, viewer)} onBack={() => tab("day")} onOpenJob={(id, visit) => go(visit ? { screen: "job", id, visit } : { screen: "job", id })} onOpenCustomer={(id) => go({ screen: "customer", id })} onOpenRequest={(id) => go({ screen: "request", id })} onNew={() => setSheet("book")} onNewQuote={() => setSheet("quote")} canSeeQuote={(q) => canSeeQuote(q, viewer)} jobStates={false} />}
      </div>
    )
  }

  // Needs action on My day (the office's own block and rows; a push is one of these): an admin reads every row, a tech the rows about their own visits. A row opens its record in place.
  // a tech's Not done lands in Ryan's Inbox with its reason and the stop (decided Dec 2 2026); a stop marked Not done in this walk adds its own row
  const notDoneRows: Attention[] = role === "admin" ? [NOT_DONE_ROW, ...stops.filter((s) => s.notDone).map((s) => ({ kind: "unplaced" as const, key: `not-done-${s.id}`, visitId: s.id, since: `${day}T19:00:00Z`, message: `${firstNameOf(s.visit?.personName) ?? "Aaron"} could not finish ${s.street}: ${s.notDone!.replace(/^Not done, /, "")}.` }))] : []
  const needRows = [...notDoneRows, ...PUSH_SAMPLES.flatMap((p) => (p.row ? [p.row] : [])).filter((r) => role === "admin" || stops.some((s) => s.id === r.visitId))]
  const needs = (
    <NeedsCard
      title={undefined}
      rows={needRows}
      onOpen={(href) => {
        const visit = new URL(href, "http://prototype.local").searchParams.get("visit")
        const to = parseHref(href)
        if (visit && find(visit)) open(visit)
        else if (to) go(to)
      }}
    />
  )

  // an admin's day in money: the office's Today strip's own function and labels, over this day's visits at their lines' price
  const figures = todayMoney(stops.flatMap((s) => (s.visit && !s.notDone ? [{ ...s.visit, ...(s.done ? { status: "completed" as const, completedOn: s.visit.completedOn ?? day } : {}), ...(s.done && s.money === "paid" && !(s.visit.payments ?? []).length ? { payments: [{ id: `pay-${s.id}`, visitId: s.id, amount: s.price, method: "cash", status: "succeeded" as const }] } : {}) }] : [])), (v) => stops.find((s) => s.id === v.id)?.price ?? 0, `${day}T19:00:00Z`)
  const dayMoney = [{ label: "Today", value: money(figures.today) }, { label: "Done", value: money(figures.done) }, { label: "Ahead", value: money(figures.ahead) }, { label: "Unpaid", value: money(figures.owed) }]

  // under the Schedule's title: the day strip, and for an admin the people switch (Me, each person, Everyone) with one line per person ("Aaron Lee: 1 of 5 done, 1 past its window")
  const owner = PEOPLE.find((x) => x.id === stopsOwner)
  const mineToday = today.rows
  const late = mineToday.filter((r) => isPastWindow(r, now)).length
  const controls = <ScheduleControls day={day} picked={picked} onPick={setPicked} people={role === "admin" ? PEOPLE : undefined} hidden={hiddenIds} onHidden={setHidden} onLine={() => setViewing((v) => !v)} lineOpen={viewing} line={role === "admin" && picked === STRIP_TODAY && owner && !hiddenIds.includes(stopsOwner) && mineToday.length > 0 ? { name: owner.name, done: mineToday.filter((r) => r.done).length, total: mineToday.length, late } : undefined} />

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
          backLabel={screen.from && find(screen.from) ? find(screen.from)!.street : "Inbox"}
          visitLine={about?.visitId ? stopLine(find(about.visitId)!, day) : undefined}
          onOpenCustomer={() => go({ screen: "customer", id: person.customerId })}
          onOpenVisit={about?.visitId ? () => open(about.visitId!) : undefined}
          onSend={(m) => (console.info("send message", person.clientId, m.channel), setMessages((all) => [...all, { id: `sent-${all.length + 1}`, clientId: person.clientId, channel: m.channel === "text" ? "sms" : "email", kind: "note", body: m.body, at: `${day}T19:00:00Z`, status: "sent" }]))}
        />
      )
    }
    if (screen.at === "inbox") return <InboxScreen items={INBOX} onBack={() => tab("day")} />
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
          ownedBy={role === "admin" && stopsOwner !== "me" ? owner?.name.split(" ")[0] : undefined}
          onMarkDone={() => setScreen({ at: "paid", id: stop.id })}
          onCollect={() => setScreen({ at: "paid", id: stop.id })}
          onPrice={(price) => update(stop.id, { price })}
          onOpenCustomer={() => go({ screen: "customer", id: customerIdOf(stop.customer) })}
          onAddPhoto={addPhoto}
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
          backLabel="Schedule"
        />
      )
    }
    if (screen.at !== "tab") return null
    if (screen.tab === "messages") return <MessagesScreen title="Inbox" top={needs} messages={messages} people={people} viewer={viewer} onOpen={(id) => setScreen({ at: "thread", id })} />
    if (picked !== STRIP_TODAY) return <MyWeekScreen onPlace={setPlacing} areas={AREAS} days={picked === WEEK ? whoDays : whoDays.filter((d) => d.day === picked)} unscheduled={waiting} onOpen={open} controls={controls} />
    return <MyDayScreen title={viewing && owner ? `${owner.name.split(" ")[0]}'s day` : "Today"} controls={controls} needsCount={needRows.length} onNeeds={() => tab("messages")} money={role === "admin" ? dayMoney : undefined} areas={AREAS} day={today} now={now} sent={sent} notice={notice || undefined} onOpen={open} who={who} onMyWay={async (id) => (console.info("on my way", id, offline ? "queued" : "sent"), setSent((s) => [...s, id]), offline && setQueued((q) => [...q, id]), { ok: true as const })} onMyWayUndo={(id) => (console.info("on my way undone", id), setSent((s) => s.filter((x) => x !== id)), setQueued((q) => q.filter((x) => x !== id)))} offline={wait} />
  })()

  // one search on every screen (the shell's magnifier): a tech finds the customers and jobs of their own visits, an admin everything the office's search finds; New customer is always its last row
  const onSearch = useCallback(
    async (q: string): Promise<SearchHit[]> => {
      const customers = customerRows().map((c) => ({ id: c.id, name: c.name, street: c.street, phone: contactOf(c.name).text }))
      const jobs = allRows().map((r) => ({ id: r.id, name: r.name, customerId: customerIdOf(r.name), title: r.title, property: r.property }))
      const found = fieldHits({ customers, jobs }, viewer, q)
      // a person's open stop is the second thing a search offers (people first, their stop, then the documents)
      const stopsOf = new Set(found.filter((h) => h.kind === "customer").map((h) => h.id))
      const mine = stops.filter((s) => !s.done && stopsOf.has(customerIdOf(s.customer))).map((s): SearchHit => ({ kind: "visit", id: s.id, title: s.street, detail: stopLine(s, day).replace(`, ${s.street}`, ""), href: `/admin/schedule?visit=${s.id}` }))
      return [...found.filter((h) => h.kind === "customer"), ...mine, ...found.filter((h) => h.kind !== "customer"), ...(viewer.role === "admin" ? await searchDesign({ invoices: INVOICES })(q) : [])]
    },
    [viewer, stops, day],
  )
  const openHit = (hit: SearchHit) => {
    if (hit.kind === "visit" && find(hit.id)) return open(hit.id)
    const to = parseHref(hit.href)
    if (to) go(to)
  }
  const current: AdminSection = screen.at === "office" ? (({ job: "jobs", customer: "customers", quote: "quotes", request: "requests", invoice: "invoices" } as Record<string, AdminSection>)[screen.route.screen] ?? (screen.route.screen as AdminSection)) : screen.at === "tab" ? SECTION_OF[screen.tab] : screen.at === "thread" ? "messages" : "home"
  const onNavigate = (id: AdminSection) => (TAB_OF[id] ? tab(TAB_OF[id]!) : setScreen({ at: "office", route: { screen: id as Route["screen"] } }))
  return (
    <DesignShell
      current={current}
      defaultSearchOpen={startSearch !== undefined}
      defaultSearchQuery={startSearch}
      mine
      tabs={fieldTabs(role)}
      tabCounts={{ messages: needRows.length }}
      without={FIELD_WITHOUT}
      // "+" is in the header for BOTH roles (Hannah, Dec 1 2026). A tech has two places (Schedule, Inbox) and the header magnifier, limited to his own customers; their name at the top right is the account menu. Ryan adds Search and More (with who is signed in and Sign out) as places
      noMore={role === "tech"}
            accountInMore={role === "admin"}
      onNavigate={onNavigate}
      create={{ label: "Create", onClick: () => setSheet("menu") }}
      onSearch={onSearch}
      searchOrder={["customer", "visit", "job", "request", "quote", "invoice"]}
      onOpenHit={openHit}
      searchAction={{ label: "New customer", onSelect: () => setSheet("customer") }}
      moreExtras={[{ id: "notifications", label: "Notifications", icon: Bell, onSelect: () => setScreen({ at: "notifications" }) }]}
    >
      {screenEl}
      {sheets}
    </DesignShell>
  )
}

