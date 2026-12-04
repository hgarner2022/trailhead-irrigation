"use client"

import { useCallback, useMemo, useState } from "react"
import { attentionLabel } from "@/components/blocks/needs-attention-action"
import { useToast } from "@/components/blocks/Toast"
import { useUndoToast } from "@/components/blocks/UndoToast"
import type { Attention } from "@/lib/admin/types"
import { CopyDialog } from "../design/CustomerDialogs"
import { cardLinkCopy } from "../design/confirm-copy"
import { useFieldType } from "./use-field-type"
import { type CreateKind, type NewCustomerValue } from "@/components/blocks/field"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { money } from "@/lib/admin/format"
import { formatPhone } from "@/lib/format/contact"
import { firstNameOf } from "@/lib/admin/people"
import { myDay, myWeek, unscheduledStops, type FieldStop } from "./field-model"
import { canSeeCustomer, type FieldViewer } from "./field-search"
import { jobIdOfStop, joinWorld } from "./field-world"
import { RecordNotFound } from "../design/RecordStates"
import { FieldOffice } from "./FieldOffice"
import { ActivityScreen } from "./ActivityScreen"
import { activityFor, type ActivityRow } from "./activity-model"
import { SearchScreen } from "./SearchScreen"
import { backWords, chipsFor, FRAME_TAB, frameTabOf, recentCustomers, type Screen, type Tab } from "./field-app-nav"
import { replyRows, unreadCount } from "./messages-model"
import { useConversations } from "@/components/blocks/messages/use-conversations"
import { INITIALLY_READ } from "@/lib/admin/fixtures/world-messages"
import type { SearchHit } from "@/lib/admin/search-hit"
import { settledWords } from "./field-pay"
import { PEOPLE } from "./field-app-fixture"
import { dayMoneyOf, messagePeople, needRowsFor, searchField } from "./field-app-lists"
import { FieldSheets } from "./FieldSheets"
import { AREAS, HISTORY, TEAM_STOPS } from "./field-fixture"
import { AtVisitScreen } from "./AtVisitScreen"
import { fieldActions } from "./field-actions"
import { MessagesScreen, NeedsListScreen } from "./MessagesScreens"
import { FieldThread } from "./FieldThread"
import { MessageRedirectProvider } from "../message-redirect"
import { ALL_MESSAGES } from "./field-fixture"
import { TODAY as STRIP_TODAY, WEEK } from "./DayStrip"
import { isPastWindow } from "./field-model"
import { ScheduleControls } from "./FieldAppParts"
import { stopLine, whoseOf, type Whose } from "./field-view"
import { FieldHomeTab } from "./FieldHomeTab"
import { needSections } from "./needs-sections"
import { NotificationSettingsScreen } from "./PushScreens"
import type { PushId } from "./push-model"
import { Bell } from "lucide-react"
import { MyDayScreen } from "./MyDayScreen"
import { MyWeekScreen } from "./MyWeekScreen"
import { PaidScreen } from "./PaidScreen"
import { FieldAppFrame, type FieldTabId } from "@/components/blocks/field"
import { parseHref, type Route } from "../design/walkthrough/routes"
import { contactOf, customerIdOf, rowOf } from "../design/walkthrough/jobs-data"
import { customerPage } from "../design/walkthrough/data"

// The team's whole phone app on sample data (Storybook only; nothing is sent or saved). Tabs come from one spec (`fieldTabSpec`), the same for both roles: Home, Schedule, Search, Messages. See docs/plans/2026-12-02-field-app-holistic-design.md.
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
  // the whole world's customers and jobs are joined for Ryan (he reads everyone's); a tech's are his own
  const [mineIds] = useState(() => joinWorld([...initial, ...teamStart], day))
  const viewer: FieldViewer = useMemo(() => ({ role, me: "me", customerIds: [...mineIds, ...quoteCustomerIds] }), [role, mineIds, quoteCustomerIds])
  const who = whoProp ?? (role === "admin" ? "Ryan" : firstNameOf(initial[0]?.visit?.personName) ?? "Ryan")
  const [screen, setScreen] = useState<Screen>(start.at === "day" ? { at: "tab", tab: "day" } : start.at === "week" ? { at: "tab", tab: "schedule" } : (start as Screen))
  const [queued, setQueued] = useState<string[]>([])
  const wait = offline ? { waiting: 2 + queued.length } : undefined
  const [placing, setPlacing] = useState<string | null>(null)
  const [sent, setSent] = useState<string[]>([])
  const [notice, setNotice] = useState("")
  const [sheet, setSheet] = useState<CreateKind | "menu" | null>(startSheet ?? null)
  const teamOwner = role === "admin" && initial[0]?.visit?.personId !== "person_truck-2" ? "person_truck-2" : "me"
  const [hiddenIds, setHidden] = useState<string[]>(() => (role === "admin" && team !== undefined ? [] : role === "admin" && teamStart.length ? [teamOwner] : []))
  const [pushOff, setPushOff] = useState<PushId[]>([])
  const [people] = useState(messagePeople)
  // the red dots are shared by everyone: a thread opened by one person is read for all; a draft is kept per customer while the app is open
  const { messages, setMessages, unread, setUnread, drafts, setDrafts } = useConversations(ALL_MESSAGES, people, INITIALLY_READ)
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
  const tab = (t: Tab) => (t !== "messages" && t !== "home" && t !== "search" && setPicked(t === "schedule" ? WEEK : STRIP_TODAY), setScreen({ at: "tab", tab: t === "schedule" ? "day" : t }))
  const open = (id: string) => (setNotice(""), setScreen((from) => ({ at: "visit", id, back: from.at === "visit" || from.at === "paid" ? from.back : from })))
  const closeSheet = () => (setSheet(null), setCustomerId(undefined))
  const stopsOwner = role === "admin" && initial[0]?.visit?.personId !== "person_truck-2" ? "me" : "person_truck-2"
  const whoDays = myWeek(shownStops, day, 7, multi)
  const waiting = unscheduledStops(shownStops)
  const baseFeed = activityFor(role, new Set(mineStops.map((x) => x.id)), day)
  // a customer's text that waits is a row of Today, in the same words as Home's: opening the thread clears it there too
  const waitingReplies = replyRows(messages, people, viewer, unread)
  const feed = { ...baseFeed, today: [...waitingReplies.map((r): ActivityRow => ({ id: `reply-${r.key}`, at: r.since, text: r.message, visitId: "", customerId: people.find((p) => p.clientId === r.key)?.customerId ?? "", group: "Today", day })), ...baseFeed.today].sort((a, b) => b.at.localeCompare(a.at)) }

  const go = (r: Route): void => {
    const stop = r.screen === "job" ? stops.find((s) => jobIdOfStop(s) === r.id) : undefined
    if (stop) return open(stop.id)
    setScreen({ at: "office", route: r })
  }
  const sheets = <FieldSheets sheet={sheet} setSheet={setSheet} closeSheet={closeSheet} customerId={customerId} stop={screen.at === "visit" || screen.at === "paid" ? find(screen.id) : undefined} role={role} viewer={viewer} fresh={fresh} setFresh={setFresh} placing={placing && find(placing) ? find(placing)! : undefined} stopPlaced={(d) => (update(placing!, { day: d, notDone: undefined }), setPlacing(null), tab("day"))} onClosePlace={() => setPlacing(null)} day={day} onOpenJob={(id) => go({ screen: "job", id })} onQuoteCreated={(id) => setScreen({ at: "office", route: { screen: "quote", id } })} />
  const office = (route: Route) => <FieldOffice route={route} role={role} viewer={viewer} people={people} go={go} onText={(id) => setScreen({ at: "thread", id, focus: true })} onBack={() => tab("search")} onNew={() => setSheet("book")} onNewQuote={() => setSheet("quote")} />

  // Needs action on My day (the office's own block and rows; a push is one of these): an admin reads every row, a tech the rows about their own visits. A row opens its record in place.
  const toast = useToast()
  const undoToast = useUndoToast()
  const [goneNeeds, setGoneNeeds] = useState<readonly string[]>([])
  const [cardLink, setCardLink] = useState<Attention | null>(null)
  const needKey = (a: Attention) => `${a.kind}-${a.key ?? a.passId ?? a.visitId ?? ""}`
  // a late visit that was marked complete leaves the list; a row that was retried is gone until its Undo
  const needRows = [...needRowsFor(role, mineStops, day), ...replyRows(messages, people, viewer, unread)].filter((r) => !goneNeeds.includes(needKey(r)) && !(r.kind === "not-closed" && find(r.visitId ?? "")?.done))
  // Round 5 (Dec 4 2026): each button does what the same control does elsewhere in the app: the Open buttons open that record, Mark complete marks the stop complete and turns to "How is this paid?", Send card link opens the office's
  // confirmation, Retry takes the row off the list with the standard Undo toast.
  const reachOf = (a: Attention) => { const stop = a.visitId ? find(a.visitId) : undefined; const name = stop?.customer ?? (a.customerId ? customerPage(a.customerId)?.name : undefined) ?? rowOf(a.jobId ?? a.passId ?? "")?.name ?? ""; return { first: name.split(" ")[0] ?? name, channel: "text" as const, phone: contactOf(name).text, email: contactOf(name).email } }
  const onNeedAction = async (a: Attention) => {
    const label = attentionLabel(a)
    const stop = a.visitId ? find(a.visitId) : undefined
    if (a.kind === "text-reply") setScreen({ at: "thread", id: a.key! })
    else if (label === "Mark complete" && stop) {
      update(stop.id, { done: true, money: "owed", moneyWord: `${money(stop.price)} unpaid` })
      setScreen({ at: "paid", id: stop.id, back: screen })
    } else if (label === "Send card link") setCardLink(a)
    else if (label === "Retry") {
      const key = needKey(a)
      setGoneNeeds((g) => [...g, key])
      undoToast("Retrying that task.", () => setGoneNeeds((g) => g.filter((k) => k !== key)))
    } else if (stop) open(stop.id)
    else if (a.jobId || a.passId) go({ screen: "job", id: (a.jobId ?? a.passId)! })
    else if (a.customerId) go({ screen: "customer", id: a.customerId })
  }
  const onOpenNeed = (href: string) => {
    const url = new URL(href, "http://prototype.local")
    const conversation = url.pathname === "/admin/messages" ? url.searchParams.get("conversation") : null
    if (conversation) return setScreen({ at: "thread", id: conversation })
    const visit = url.searchParams.get("visit")
    const to = parseHref(href)
    if (visit && find(visit)) open(visit)
    else if (to) go(to)
  }
  const owner = PEOPLE.find((x) => x.id === stopsOwner)
  const controls = <ScheduleControls day={day} picked={picked} onPick={setPicked} people={role === "admin" ? PEOPLE : undefined} hidden={hiddenIds} onHidden={setHidden} />
  // Undo on Mark complete takes the stop back to the stop screen: a payment screen for a visit that is no longer done is the stop
  const shown: Screen = screen.at === "paid" && find(screen.id) && !find(screen.id)!.done ? { at: "visit", id: screen.id, back: screen.back } : screen
  const onSearch = useCallback((q: string) => searchField(viewer, stops, day, q), [viewer, stops, day])
  const openHit = (hit: SearchHit) => {
    if (hit.kind === "visit" && find(hit.id)) return open(hit.id)
    const to = parseHref(hit.href)
    if (to) go(to)
  }
  const screenEl = (() => {
    const screen = shown
    if (screen.at === "notifications") return <NotificationSettingsScreen role={role} off={pushOff} onToggle={(id, on) => setPushOff((o) => (on ? o.filter((x) => x !== id) : [...o, id]))} onBack={() => tab("home")} backLabel="Home" />
    if (screen.at === "activity") return <ActivityScreen today={feed.today} earlier={feed.earlier} about={(r) => { const st = find(r.visitId); return st ? `${st.customer}, ${st.street}` : ((() => { const p = people.find((x) => x.customerId === r.customerId); return p?.street ?? (p?.phone ? formatPhone(p.phone) : r.customerId) })()) }} onBack={() => tab("home")} onOpen={(r) => (r.id.startsWith("reply-") ? setScreen({ at: "thread", id: r.id.slice(6) }) : find(r.visitId) ? open(r.visitId) : go({ screen: "customer", id: r.customerId }))} offline={wait} />
    if (screen.at === "needs") return <NeedsListScreen key={screen.kind ?? "all"} viewer={viewer} needRows={needRows} onOpenNeed={onOpenNeed} onNeedAction={onNeedAction} initialKind={screen.kind} personOf={(r) => (r.visitId ? find(r.visitId)?.visit?.personName ?? undefined : undefined)} onBack={() => tab("home")} offline={wait} />
    if (screen.at === "tab" && screen.tab === "search") return <SearchScreen recent={recentCustomers(role === "admin" ? stops : mineStops, day)} chips={chipsFor(role)} onSearch={onSearch} onOpenHit={openHit} onOpenRecent={(id) => go({ screen: "customer", id })} onList={(id) => go({ screen: id } as Route)} defaultQuery={startSearch} offline={wait} />
    if (screen.at === "thread") {
      const person = people.find((x) => x.clientId === screen.id)
      if (!person || !canSeeCustomer(person.customerId, viewer)) return <RecordNotFound section="customers" />
      return <FieldThread key={person.clientId} person={person} focus={screen.focus} from={screen.from && find(screen.from) ? find(screen.from)! : undefined} messages={messages} setMessages={setMessages} setUnread={setUnread} drafts={drafts} setDrafts={setDrafts} day={day} now={now} who={who} find={find} open={open} go={go} onList={() => tab("messages")} offline={wait} onNewCustomer={() => (setFresh({ name: "", mobile: formatPhone(person.phone ?? ""), street: "" }), setSheet("customer"))} />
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
          onBack={() => (screen.back ? setScreen(screen.back) : tab("day"))}
          backLabel={backWords(screen.back)}
          actions={fieldActions({ stop, update: (over) => update(stop.id, over), drop: () => (setStops((all) => all.filter((s) => s.id !== stop.id)), tab("day")), leave: () => tab("day") })}
          onNotDoneLater={() => tab("day")}
          onOpenThread={() => stop.visit?.clientId && setScreen({ at: "thread", id: stop.visit.clientId, from: stop.id, focus: true })}
          onMyWay={async (notify) => (console.info("on my way", stop.id, notify ? "text" : "quiet", offline ? "queued" : "sent"), setSent((s) => [...s, stop.id]), offline && notify && setQueued((q) => [...q, stop.id]), { ok: true as const })}
          onMyWayUndo={() => (console.info("on my way undone", stop.id), setSent((s) => s.filter((x) => x !== stop.id)), setQueued((q) => q.filter((x) => x !== stop.id)))}
          offline={wait}
          canReassign={role === "admin"}
          ownedBy={teamIds.has(stop.id) ? teamName.split(" ")[0] : role === "admin" && stopsOwner !== "me" ? owner?.name.split(" ")[0] : undefined}
          onMarkDone={() => setScreen({ at: "paid", id: stop.id, back: screen.back })}
          onCollect={() => setScreen({ at: "paid", id: stop.id, back: screen.back })}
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
    if (screen.tab === "home") return <FieldHomeTab role={role} mine={mineStops} team={teamStops} teamName={teamName} meName={PEOPLE[0]!.name} day={day} now={now} needRows={needRows} sent={sent} who={who} onOpen={open} onMyWay={async (id) => (console.info("on my way", id, offline ? "queued" : "sent"), setSent((s) => [...s, id]), offline && setQueued((q) => [...q, id]), { ok: true as const })} onMyWayUndo={(id) => setSent((s) => s.filter((x) => x !== id))} onPerson={(id) => (setHidden(PEOPLE.map((p) => p.id).filter((x) => x !== id)), tab("day"))} onEveryone={() => (setHidden([]), tab("day"))} onNeeds={(kind) => setScreen({ at: "needs", kind })} onSchedule={() => tab("day")} />
    if (screen.tab === "messages") return <MessagesScreen messages={messages} people={people} viewer={viewer} unread={unread} today={day} onOpen={(id) => setScreen({ at: "thread", id })} onCompose={() => tab("search")} offline={wait} />
    if (picked !== STRIP_TODAY) return <MyWeekScreen whose={whose} onPlace={setPlacing} areas={AREAS} days={picked === WEEK ? whoDays : whoDays.filter((d) => d.day === picked)} unscheduled={waiting} onOpen={open} controls={controls} />
    return <MyDayScreen whose={whose} title="Schedule" controls={controls} areas={AREAS} day={today} now={now} sent={sent} notice={notice || undefined} onText={(id) => { const c = find(id)?.visit?.clientId; if (c) setScreen({ at: "thread", id: c, from: id, focus: true }) }} onOpen={open} who={who} onMyWay={async (id) => (console.info("on my way", id, offline ? "queued" : "sent"), setSent((s) => [...s, id]), offline && setQueued((q) => [...q, id]), { ok: true as const })} onMyWayUndo={(id) => (console.info("on my way undone", id), setSent((s) => s.filter((x) => x !== id)), setQueued((q) => q.filter((x) => x !== id)))} offline={wait} />
  })()

  const [seen, setSeen] = useState(false)
  const notifications = { id: "notifications", label: "Notifications", icon: Bell, onSelect: () => setScreen({ at: "notifications" }) }
  // the count on the tab is the red dots this person may see (Jobber's)
  const waitingMessages = unreadCount(messages, people, viewer, unread)
  // no "+" where a screen pins its own bar of actions (the stop, Paid, a thread) or is a record page with its own footer (Jobber replaces it on the visit page too)
  const hasOwnBar = screen.at === "visit" || screen.at === "paid" || screen.at === "thread" || screen.at === "notifications" || (screen.at === "office" && "id" in screen.route && Boolean(screen.route.id))
  return (
    <MessageRedirectProvider value={(f) => { const p = people.find((x) => x.name === (f.customer ?? "")); if (p) setScreen({ at: "thread", id: p.clientId, focus: true }) }}>
    <FieldAppFrame
      role={role}
      tab={frameTabOf(shown)}
      atHome={shown.at === "tab" && shown.tab === "home"}
      onTab={(id) => (id === "home" ? tab("home") : id === "schedule" ? tab("day") : id === "search" ? tab("search") : tab("messages"))}
      messages={waitingMessages}
      onCreate={hasOwnBar ? undefined : () => setSheet("menu")}
      activity={{ count: seen ? 0 : feed.today.length, onOpen: () => (setSeen(true), setScreen({ at: "activity" })) }}
      user={{ name: role === "admin" ? "Ryan Garner" : (initial[0]?.visit?.personName ?? who), initials: (role === "admin" ? "Ryan Garner" : (initial[0]?.visit?.personName ?? who)).split(" ").map((w) => w[0]).join("") }}
      more={{ rows: [notifications] }}
    >
      {screenEl}
      {sheets}
      {cardLink && <CopyDialog copy={cardLinkCopy(reachOf(cardLink))} onClose={() => setCardLink(null)} onDone={() => toast(`Card link texted to ${reachOf(cardLink).first}`)} />}
    </FieldAppFrame>
    </MessageRedirectProvider>
  )
}
