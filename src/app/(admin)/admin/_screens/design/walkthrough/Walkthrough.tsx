"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react"
import { AdminShell, type AdminSection } from "@/components/blocks/AdminShell"
import { ToastProvider, useToast } from "@/components/blocks/Toast"
import { INVOICES, allRows, customerPage, ownerOf, resetExtras, resolveRoute, searchWorld } from "./data"
import { pastDueCount } from "../invoice-search"
import { NewJobSheet, RouteScreen } from "./WalkScreens"
import { NewQuoteHost } from "./WalkQuotes"
import { pickOf, type ServicePick } from "../requests/request-catalogue"
import type { CustomerChoice } from "../../CustomerPicker"
import { MessageView, ReceiptOwner, ReceiptOwnerId, ReceiptToast, newestPayment, paidFrom, useReceiptToast, type Paid } from "./receipts"
import { navigate, parseHref, type Route } from "./routes"
import { ScheduleOverlays } from "../ScheduleOverlays"
import { WALK_PEOPLE } from "./visits-data"
import { resetWalkSchedule, searchDays, walkSchedule } from "./walk-schedule"
import { useWorldState } from "../schedule-world-store"
import { newCount } from "../requests/request-model"
import { requestStore, useRequests } from "../requests/request-store"
import { waitingCount } from "../quotes/quote-list-model"
import { useQuoteWorld, walkQuotes } from "../quotes/quote-store"
import { WalkGuide } from "./WalkGuide"
import { MessagesView } from "./WalkExtras"
import { EmptyView } from "./WalkEmpty"
import { TechView } from "./WalkTech"
import { Strip } from "./WalkStrip"
import { PhoneTeamApp, usePhoneWidth } from "./WalkPhoneApp"
import { WalkPhone } from "./WalkPhone"
import { isEmbedded, loadPlace, savePlace, type Device } from "./walk-persist"
import { FIELD_DAY } from "@/components/blocks/admin-nav"
import { OFFICE_STEPS, TECH_STEPS, type ExtraKey, type TechKey, type Who } from "./walk-guide"
import { WalkMessagesProvider, useWalkMessagesHost } from "./walk-messages"
import { MessageRedirectProvider } from "../../message-redirect"

// The one clickable admin prototype (docs/plans/2026-11-19-prototype-walkthrough-spec.md, section 2): the real AdminShell around a screen chosen by
// an in-memory route stack, no Next router and no address changes (Storybook owns the URL). Navigation is by intercepting the links the pages
// already draw (a record chip's href, the rail, a crumb): one capture-phase click on the root parses the href into a route. A link that leaves
// the prototype (tel:, mailto:, Stripe, the pay page) opens nowhere and says so in a toast. A table row opens its first record, a Cmd+K hit opens
// its route. The rail is the shell's own nine items in their one order (`NAV`): the walkthrough hands the shell `requests`, `quotes` and `invoices` and patches nothing.

const USER = { initials: "RG", name: "Ryan" }
const SECTION_OF: Record<Route["screen"], AdminSection> = { home: "home", schedule: "schedule", requests: "requests", request: "requests", jobs: "jobs", job: "jobs", quotes: "quotes", quote: "quotes", customers: "customers", customer: "customers", invoices: "invoices", invoice: "invoices", receipt: "jobs", reports: "reports", settings: "settings" }
const START: Route = { screen: "jobs" }
/** The empty screen a step of the "Empty and error screens" group opens (the chips on it switch to another). */
const emptyOf = (step: string | null) => { const to = OFFICE_STEPS.find((o) => o.key === step)?.to; return to && "which" in to ? to.which : undefined }

// The shell is keyed by route, so a toast raised while a record is being left would go with the old shell: `later` holds one until the new shell mounts.
function ToastBridge({ toastRef, laterRef }: { toastRef: { current: (m: string) => void }; laterRef: { current: string | null } }) {
  const toast = useToast()
  useEffect(() => {
    toastRef.current = toast
    if (laterRef.current) {
      toast(laterRef.current)
      laterRef.current = null
    }
  }, [toast, toastRef, laterRef])
  return null
}

const INTERACTIVE = "a, button, input, select, textarea, label, [role=checkbox], [role=menuitem], [role=combobox]"
const KIND_ORDER = ["quote", "invoice", "job", "customer"]

/** `start` is the first screen; `startStack` is a whole way in (so Back has somewhere to go); `startSearch` opens Cmd+K and `startSheet` the New job sheet, so a story can show either with no script. */
export function Walkthrough(props: WalkthroughProps) {
  // on a phone the walk is the team app, never the office with its own bar
  const phone = usePhoneWidth()
  const saved = typeof window !== "undefined" && isEmbedded(window.location.search) ? loadPlace()?.who : undefined
  return phone ? <PhoneTeamApp who={(saved ?? props.startWho) === "tech" ? "tech" : "ryan"} /> : <OfficeWalk {...props} />
}

type WalkthroughProps = { start?: Route; startStack?: Route[]; startSearch?: boolean; startSheet?: { customer?: string }; startWho?: Who; startStep?: string | null }

function OfficeWalk({ start = START, startStack, startSearch = false, startSheet, startWho = "ryan", startStep = null }: { start?: Route; startStack?: Route[]; startSearch?: boolean; startSheet?: { customer?: string }; startWho?: Who; startStep?: string | null }) {
  // A clean start every time it opens: the requests Ryan answered, the quotes sent and the jobs made in an earlier story are forgotten, so a story opens as it was drawn
  useState(() => (requestStore.reset(), walkQuotes.reset(), resetExtras(), resetWalkSchedule(), null))
  // the phone view is this same walk in an iframe, 375 wide: it picks up the place the desktop view saved
  const [embedded] = useState(() => typeof window !== "undefined" && isEmbedded(window.location.search))
  const [resumed] = useState(() => (embedded ? loadPlace() : null))
  const [device, setDevice] = useState<Device>("desktop")
  const [stack, setStack] = useState<Route[]>(() => resumed?.stack ?? startStack ?? [start])
  const [epoch, setEpoch] = useState(0)
  const [sheet, setSheet] = useState<{ customer?: string; day?: string; phone?: string; key: number } | null>(startSheet ? { customer: startSheet.customer, key: 1 } : null)
  const [quoteSheet, setQuoteSheet] = useState<{ customer?: string; choice?: CustomerChoice; pick?: ServicePick; key: number } | null>(null)
  const [made, setMade] = useState(0)
  // The guide (Dec 1 2026): who you are, the step you are on, and a screen that is not a route (Messages, the empty states); the tech's view is its own screen
  const [who, setWho] = useState<Who>(resumed?.who ?? startWho)
  const [step, setStep] = useState<string | null>(resumed ? resumed.step : startStep)
  const [extra, setExtra] = useState<ExtraKey | null>(() => { if (resumed) return resumed.extra; const to = OFFICE_STEPS.find((o) => o.key === startStep)?.to; return startWho === "ryan" && to && "extra" in to ? to.extra : null })
  const [message, setMessage] = useState<{ channel: "text" | "email"; paid: Paid } | null>(null)
  // the customer whose page is open: the receipt toast names them, not a fixed person
  const ownerName = useRef("the customer")
  const receiptToast = useReceiptToast(useCallback(() => ownerName.current, []))
  // Requests: the fixtures, what Ryan did to them and what the customer walkthrough sent; the rail's badge counts the New ones
  const requests = useRequests()
  const quoteWorld = useQuoteWorld()
  // a move on the Schedule changes the Jobs grid's Next and Who, the customer page and the job page: they read the one calendar
  const calendar = useWorldState(walkSchedule())
  // the grid's rows: the world's, then the jobs made here (and the jobs a request became)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => allRows(), [made, requests, quoteWorld, calendar.visits, calendar.unscheduled])
  const toastRef = useRef<(m: string) => void>(() => undefined)
  const laterToast = useRef<string | null>(null)
  // New work for an archived customer brings them back; the toast shows on the job's page that opens next
  const onActiveAgain = useCallback((name: string) => { laterToast.current = `${name} is active again.` }, [])
  const top = stack[stack.length - 1]!
  // the customer of the record that is open, or of the last record the walk came through (the receipt page and the message dialog are about that customer)
  const ownerId = [...stack].reverse().map((r) => ownerOf(r)).find(Boolean)
  const ownerFirst = customerPage(ownerId ?? "")?.name.split(" ")[0] ?? "the customer"
  ownerName.current = ownerFirst

  const go = useCallback((parsed: Route) => {
    setExtra(null)
    if (parsed.newQuote) {
      // New quote opens its sheet over the page it was asked from (a customer's page, the Quotes list); from anywhere else it opens on the Quotes list
      const who = parsed.id ? resolveRoute({ screen: "customer", id: parsed.id }).id : undefined
      setSheet(null)
      setQuoteSheet({ customer: who, key: Date.now() })
      setStack((s) => (["quotes", "customer"].includes(s[s.length - 1]!.screen) ? s : [{ screen: "quotes" }]))
      return
    }
    if (parsed.newJob) {
      const who = parsed.id ? resolveRoute({ screen: "customer", id: parsed.id }).id : undefined
      setSheet({ customer: who, key: Date.now() })
      setStack((s) => (["jobs", "schedule"].includes(s[s.length - 1]!.screen) ? s : [START]))
      return
    }
    setSheet(null)
    setQuoteSheet(null)
    setStack((s) => {
      const cur = s[s.length - 1]!
      const owner = ownerOf(cur)
      // a link to a list is that list, always (a crumb names the parent list and goes to it); a record link opens this world's record
      return navigate(s, resolveRoute(parsed, owner))
    })
  }, [])

  // Messages: the conversations' state and the drawer (the top bar's icon, Home's rows, a customer's Send a message); a number no customer has goes to New job's New customer with the number filled in
  const host = useWalkMessagesHost({ go, onNewCustomer: (phone) => (setQuoteSheet(null), setSheet({ phone, key: Date.now() })) })

  // A Cmd+K hit: a customer, a job, a request, a quote or an invoice (by its number) opens its own page
  const goHit = (kind: string, id: string) => go({ screen: kind as "customer" | "job" | "request" | "quote" | "invoice", id })

  const outside = (href: string) => toastRef.current(`Outside the prototype: ${href}`)

  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const target = e.target as Element
    const stop = () => (e.preventDefault(), e.stopPropagation())
    // a Cmd+K hit
    const item = target.closest("[cmdk-item]")
    if (item) {
      const hit = (item.getAttribute("data-value") ?? "").match(/^(customer|job|request|quote|invoice)-(.+)$/)
      if (hit) goHit(hit[1]!, hit[2]!)
      return
    }
    const a = target.closest("a[href]")
    if (a) {
      const href = a.getAttribute("href") ?? ""
      if (href.startsWith("#")) return
      stop()
      // a customer's text on Home opens its conversation in the drawer
      if (href.startsWith("/admin/messages")) { const id = new URL(href, "http://prototype.local").searchParams.get("conversation"); if (id) host.value.open(id); return }
      // the phone bar's My day (a person who takes visits): the field view with their own visits
      if (href === FIELD_DAY) return (setWho("ryanField"), setStep("day"), setExtra(null))
      const route = parseHref(href)
      if (route) go(route)
      else if (/^\/account\/receipts\//.test(href)) openReceipt({ ...paidFrom(a.closest("tr, li")?.textContent ?? ""), id: decodeURIComponent(href.replace(/^\/account\/receipts\//, "")) })
      else outside(href)
      return
    }
    // a Receipt (or refund) row of Messages opens what the customer got
    const row = target.closest("tr, li")
    const said = row?.textContent ?? ""
    if (row && !target.closest(INTERACTIVE) && /Delivered/.test(said) && /Receipt|refunded/.test(said) && /Text|Email/.test(said)) {
      stop()
      setMessage({ channel: /Email/.test(said) ? "email" : "text", paid: /refunded/i.test(said) ? { way: "refund" } : (newestPayment() ?? { way: "card" }) })
      return
    }
    // a table row opens its record: the first chip in it
    const tr = target.closest("tr")
    // a request row opens through its name, never through the customer it matches
    if (tr && !target.closest(INTERACTIVE) && !tr.closest("[data-slot=requests-list]")) {
      const chips = KIND_ORDER.map((k) => tr.querySelector(`a[data-kind=${k}]`)).filter(Boolean) as Element[]
      const route = chips[0] && parseHref(chips[0].getAttribute("href") ?? "")
      if (route) {
        stop()
        go(route)
      }
    }
  }

  // Enter on a chosen Cmd+K hit opens it too (a click is caught above)
  const onKeyDownCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter") return
    const item = (e.target as Element).closest("[cmdk-root]")?.querySelector("[cmdk-item][aria-selected=true]")
    const hit = (item?.getAttribute("data-value") ?? "").match(/^(customer|job|request|quote|invoice)-(.+)$/)
    if (hit) goHit(hit[1]!, hit[2]!)
  }

  const openReceipt = (paid: Paid) => {
    setSheet(null)
    setStack((s) => navigate(s, { screen: "receipt", id: `${paid.way}|${paid.ref ?? ""}|${paid.id ?? ""}` }))
  }
  const startOver = () => {
    setSheet(null)
    setQuoteSheet(null)
    resetExtras()
    resetWalkSchedule()
    requestStore.reset()
    walkQuotes.reset()
    setMade((n) => n + 1)
    setStack([START])
    setExtra(null)
    setStep(null)
    setEpoch((n) => n + 1)
  }
  useEffect(() => savePlace({ who, step, stack, extra }), [who, step, stack, extra])
  const onDevice = (d: Device) => {
    if (d === "desktop") {
      // the phone may have moved: take its place back
      const p = loadPlace()
      if (p) {
        setWho(p.who)
        setStep(p.step)
        setStack(p.stack)
        setExtra(p.extra)
      }
    }
    setDevice(d)
  }
  const jump = (index: number) => (setExtra(null), setStack((s) => s.slice(0, index + 1)))
  const onWho = (w: Who) => (setWho(w), setStep(null), setExtra(null))
  const onStep = (key: string) => {
    setStep(key)
    if (who !== "ryan") return
    const to = OFFICE_STEPS.find((s) => s.key === key)!.to
    setSheet(null)
    setQuoteSheet(null)
    if ("extra" in to) setExtra(to.extra)
    else {
      setExtra(null)
      setStack((s) => navigate(s, to.route))
    }
  }

  if (device === "phone" && !embedded) return <WalkPhone who={who} step={step} onWho={onWho} onStep={onStep} onDevice={onDevice} />

  if (who !== "ryan") {
    return (
      <ToastProvider>
        <div data-slot="walkthrough" data-route="tech" className="mx-auto max-w-(--page-wide) px-4 py-4">
          {!embedded && <WalkGuide who={who} step={step} onWho={onWho} onStep={onStep} device={embedded ? undefined : device} onDevice={onDevice} />}
          <TechView who={who} step={(TECH_STEPS.find((s) => s.key === step)?.key ?? "day") as TechKey} />
        </div>
      </ToastProvider>
    )
  }

  return (
    <ReceiptOwner.Provider value={ownerFirst}>
    <ReceiptOwnerId.Provider value={ownerId}>
    <WalkMessagesProvider value={host.value}>
    <MessageRedirectProvider value={host.redirect.value} handles={host.redirect.handles} keepEmail>
    <div data-slot="walkthrough" data-route={`${top.screen}${top.id ? `:${top.id}` : ""}`} style={{ display: "contents" }} onClickCapture={onClickCapture} onKeyDownCapture={onKeyDownCapture}>
      <AdminShell mine messages={{ count: host.count, onOpen: host.openList }} key={`${top.screen}:${top.id ?? ""}`} current={SECTION_OF[top.screen]} user={USER} defaultSearchOpen={startSearch} requests={{ count: newCount(requests) }} quotes={{ count: waitingCount(Object.values(quoteWorld.quotes)) }} invoices={{ count: pastDueCount(INVOICES) }} onSearch={async (q) => [...searchWorld(q), ...searchDays(q)]} profileHref="/admin/profile" helpHref="/admin/help">
        <ToastBridge toastRef={toastRef} laterRef={laterToast} />
        {!embedded && <WalkGuide who={who} step={step} onWho={onWho} onStep={onStep} device={embedded ? undefined : device} onDevice={onDevice} />}
        <Strip stack={stack} onJump={jump} onStartOver={startOver} owner={ownerFirst} />
        {extra && <div key={`${extra}-${step}`}>{extra === "messages" ? <MessagesView phone={embedded} /> : <EmptyView initial={emptyOf(step)} />}</div>}
        <div key={`${epoch}-${top.screen}-${top.id ?? ""}`} hidden={Boolean(extra)}>
          <RouteScreen route={top} rows={rows} onBack={() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))} onOpenJob={(id, visit) => go(visit ? { screen: "job", id, visit } : { screen: "job", id })} onOpenSettings={() => go({ screen: "settings" })} onOpenCustomer={(id) => go({ screen: "customer", id })} onOpenRequest={(id) => go({ screen: "request", id })} onNew={(day) => (go({ screen: "jobs", newJob: true }), day && setSheet((s) => (s ? { ...s, day } : s)))} onNewQuote={() => go({ screen: "quotes", newQuote: true })} onJobCreated={(id, message, mode) => ((laterToast.current = message), go({ screen: mode === "quote" ? "quote" : "job", id }))} />
        </div>
        <NewJobSheet sheet={sheet} onClose={() => setSheet(null)} onMade={() => setMade((n) => n + 1)} onCreated={(id) => go({ screen: "job", id })} onActiveAgain={onActiveAgain} onNewQuote={({ customer, serviceName }) => (setSheet(null), setQuoteSheet({ choice: customer, pick: pickOf(serviceName), key: Date.now() }))} />
        <NewQuoteHost sheet={quoteSheet} onClose={() => setQuoteSheet(null)} onCreated={(id) => (setQuoteSheet(null), go({ screen: "quote", id }))} />
      </AdminShell>
      <ScheduleOverlays store={walkSchedule()} people={WALK_PEOPLE} />
      {host.drawer}
      {receiptToast.toast && <ReceiptToast text={receiptToast.toast.text} onView={() => (openReceipt(receiptToast.toast!.paid), receiptToast.clear())} />}
      {message && <MessageView channel={message.channel} paid={message.paid} onClose={() => setMessage(null)} />}
    </div>
    </MessageRedirectProvider>
    </WalkMessagesProvider>
    </ReceiptOwnerId.Provider>
    </ReceiptOwner.Provider>
  )
}
