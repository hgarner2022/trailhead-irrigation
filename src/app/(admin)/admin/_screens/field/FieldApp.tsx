"use client"

import { useState } from "react"
import { FieldHeader, FieldSheet, HeaderButtons, NewCustomerSheet, QuickCreate, type CreateKind, type NewCustomerValue } from "@/components/blocks/field"
import { PhoneList } from "@/components/blocks/PhoneList"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { money } from "@/lib/admin/format"
import { firstNameOf } from "@/lib/admin/people"
import { myDay, myWeek, type FieldStop } from "./field-model"
import { settledWords } from "./field-pay"
import { CUSTOMERS, INBOX, OFFERS, PEOPLE } from "./field-app-fixture"
import { BookJob } from "./BookJob"
import { AREAS, HISTORY } from "./field-fixture"
import { FieldNewQuote } from "./FieldQuotes"
import { canSeeQuote, type QuoteViewer } from "./quote-access"
import { walkQuotes } from "../design/quotes/quote-store"
import { AtVisitScreen } from "./AtVisitScreen"
import { fieldActions } from "./field-actions"
import { FieldShell } from "./FieldShell"
import { InboxScreen } from "./InboxScreen"
import { MyDayScreen } from "./MyDayScreen"
import { MyWeekScreen } from "./MyWeekScreen"
import { PaidScreen } from "./PaidScreen"
import type { AdminSection } from "@/components/blocks/AdminShell"
import { DesignShell } from "../design/DesignShell"
import { RouteScreen } from "../design/walkthrough/WalkScreens"
import { parseHref, type Route } from "../design/walkthrough/routes"
import { allRows, customerIdOf } from "../design/walkthrough/jobs-data"
import { Button } from "@/components/ui/button"

// The tech's whole app, clickable, on fixtures (Storybook only; nothing is sent and nothing is saved). Four tabs (My day, Schedule, Customers, More) and "+" in the header for quick create (Book a job, Send a quote, New customer),
// each a bottom sheet. From My day: On my way (confirmed once), Mark done, then "How is this paid?"; once paid the next visit is one press away. `role` is Hannah's rule of Dec 1 2026: a tech sees their own schedule only;
// an admin has the People menu on the Schedule. Every press is a state change here and a console line.

type Tab = "day" | "schedule" | "customers" | "jobs"
// one shell: the bar is the office's own (`AdminTabBar` with My day in Home's place, More the office's More sheet with counts); every row opens the office's real page inside it
type Screen = { at: "tab"; tab: Tab } | { at: "visit"; id: string } | { at: "paid"; id: string } | { at: "office"; route: Route } | { at: "inbox" }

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
  /** the customers this person has visits with: their quotes are theirs to see, with the ones they made (a tech sees only their own work) */
  quoteCustomerIds?: readonly string[]
}

const ok = async () => ({ ok: true as const })

export function FieldApp({ stops: initial, day, now, photos = [], addPhoto, role = "tech", who: whoProp, start = { at: "tab", tab: "day" }, startSheet, startCustomer, quoteCustomerIds = [] }: FieldAppProps) {
  const viewer: QuoteViewer = { role, me: "me", customerIds: quoteCustomerIds }
  const [stops, setStops] = useState(initial)
  // the signed-in person: the first name of the person the visits are assigned to (the data's own), Ryan for the admin walk
  const who = whoProp ?? (role === "admin" ? "Ryan" : firstNameOf(initial[0]?.visit?.personName) ?? "Ryan")
  const [screen, setScreen] = useState<Screen>(start.at === "day" ? { at: "tab", tab: "day" } : start.at === "week" ? { at: "tab", tab: "schedule" } : (start as Screen))
  const [sent, setSent] = useState<string[]>([])
  const [notice, setNotice] = useState("")
  const [sheet, setSheet] = useState<CreateKind | "menu" | null>(startSheet ?? null)
  const [hiddenIds, setHidden] = useState<string[]>(role === "admin" ? ["person_truck-2"] : [])
  const [query, setQuery] = useState("")
  const [stage, setStage] = useState<string[]>([])
  const [customerId, setCustomerId] = useState<string | undefined>(startCustomer)
  const [fresh, setFresh] = useState<NewCustomerValue>({ name: "", mobile: "", street: "" })
  // a visit the walk opens directly is already underway: its bar says Mark done
  const direct = start.at === "visit" ? start.id : undefined
  const today = myDay(stops, day)
  const find = (id: string) => stops.find((s) => s.id === id)!
  const update = (id: string, over: Partial<FieldStop>) => setStops((all) => all.map((s) => (s.id === id ? { ...s, ...over } : s)))
  const tab = (t: Tab) => setScreen({ at: "tab", tab: t })
  const open = (id: string) => (setNotice(""), setScreen({ at: "visit", id }))
  const closeSheet = () => (setSheet(null), setCustomerId(undefined))
  const whoDays = hiddenIds.includes("person_truck-2") ? myWeek([], day) : myWeek(stops, day)
  const nav = { onCreate: () => setSheet("menu") }

  const sheets = (
    <>
      <FieldSheet open={sheet === "menu"} onOpenChange={(o) => !o && setSheet(null)} title="Create">
        <QuickCreate onPick={(k) => setSheet(k)} />
      </FieldSheet>
      <BookJob open={sheet === "book"} onOpenChange={(o) => !o && closeSheet()} customerId={customerId} role={role} onNewQuote={() => (closeSheet(), setSheet("quote"))} onOpenJob={(id) => (closeSheet(), go({ screen: "job", id }))} />
      <FieldNewQuote store={walkQuotes} viewer={viewer} open={sheet === "quote"} onOpenChange={(o) => !o && setSheet(null)} onCreated={(id) => (setSheet(null), setScreen({ at: "office", route: { screen: "quote", id } }))} />
      <FieldSheet open={sheet === "customer"} onOpenChange={(o) => !o && closeSheet()} title="New customer" primary={{ label: "Add customer", disabled: !fresh.name.trim() || !fresh.mobile.trim() || !fresh.street.trim(), onClick: closeSheet }}>
        <NewCustomerSheet value={fresh} onChange={setFresh} />
      </FieldSheet>
    </>
  )

  // every record the office has a page for opens its REAL page, by id, from the walkthrough's world (the same rows, customers, quotes, requests and invoices): a stack so Back returns to the list
  const jobRowOf = (customer: string) => allRows().find((r) => r.name === customer)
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
        {gated ? <p className="type-admin-body text-foreground">That page is not yours.</p> : <RouteScreen route={route} rows={allRows()} onBack={() => tab("day")} onOpenJob={(id, visit) => go(visit ? { screen: "job", id, visit } : { screen: "job", id })} onOpenCustomer={(id) => go({ screen: "customer", id })} onOpenRequest={(id) => go({ screen: "request", id })} onNew={() => setSheet("book")} onNewQuote={() => setSheet("quote")} canSeeQuote={(q) => canSeeQuote(q, viewer)} />}
      </div>
    )
  }

  const screenEl = (() => {
    if (screen.at === "inbox") return <InboxScreen items={INBOX} onBack={() => tab("day")} />
    if (screen.at === "office") return office(screen.route)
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
          onOpenCustomer={() => go({ screen: "customer", id: customerIdOf(stop.customer) })}
          onOpenJob={() => go(jobRowOf(stop.customer) ? { screen: "job", id: jobRowOf(stop.customer)!.id } : { screen: "jobs" })}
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
    if (screen.tab === "customers") return office({ screen: "customers" })
    if (screen.tab === "jobs") return office({ screen: "jobs" })
    return <MyDayScreen areas={AREAS} day={today} now={now} sent={sent} notice={notice || undefined} onOpen={open} onMyWay={async (id) => (console.info("on my way", id), setSent((s) => [...s, id]), { ok: true as const })} {...nav} />
  })()

  const current: AdminSection = screen.at === "office" ? (({ job: "jobs", customer: "customers", quote: "quotes", request: "requests", invoice: "invoices" } as Record<string, AdminSection>)[screen.route.screen] ?? (screen.route.screen as AdminSection)) : screen.at === "tab" ? ({ day: "home", schedule: "schedule", customers: "customers", jobs: "jobs" } as const)[screen.tab] : "home"
  const onNavigate = (id: AdminSection) => (id === "home" ? tab("day") : id === "schedule" || id === "customers" || id === "jobs" ? tab(id === "schedule" ? "schedule" : id === "customers" ? "customers" : "jobs") : setScreen({ at: "office", route: { screen: id as Route["screen"] } }))
  return (
    <DesignShell current={current} mine onNavigate={onNavigate}>
      {screenEl}
      {sheets}
    </DesignShell>
  )
}

