"use client"

import { useState } from "react"
import { AppTabBar, BookJobSheet, FieldHeader, FieldSheet, HeaderButtons, NewCustomerSheet, QuickCreate, QuoteSheet, type AppTab, type CreateKind, type NewCustomerValue, type QuoteLine } from "@/components/blocks/field"
import { PhoneList } from "@/components/blocks/PhoneList"
import { NO_PICK, type DayTimePick } from "@/lib/booking/day-time"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { money } from "@/lib/admin/format"
import { myDay, myWeek, type FieldStop } from "./field-model"
import { settledWords } from "./field-pay"
import { CUSTOMERS, INBOX, JOBS, JOB_FILTERS, OFFERS, PEOPLE, PRICE, SERVICES } from "./field-app-fixture"
import { AtVisitScreen } from "./AtVisitScreen"
import { FieldShell } from "./FieldShell"
import { InboxScreen } from "./InboxScreen"
import { MoreScreen } from "./MoreScreen"
import { MyDayScreen } from "./MyDayScreen"
import { MyWeekScreen } from "./MyWeekScreen"
import { PaidScreen } from "./PaidScreen"

// The tech's whole app, clickable, on fixtures (Storybook only; nothing is sent and nothing is saved). Four tabs (My day, Schedule, Customers, More) and "+" in the header for quick create (Book a job, Send a quote, New customer),
// each a bottom sheet. From My day: On my way (confirmed once), Mark done, then "How is this paid?"; once paid the next visit is one press away. `role` is Hannah's rule of Dec 1 2026: a tech sees their own schedule only;
// an owner has the people picker on the Schedule. Every press is a state change here and a console line.

type Screen = { at: "tab"; tab: AppTab } | { at: "visit"; id: string } | { at: "paid"; id: string } | { at: "inbox" } | { at: "jobs" }

export interface FieldAppProps {
  stops: FieldStop[]
  day: string
  now: number
  photos?: PhotoItem[]
  addPhoto?: (file: File) => Promise<AddPhotoResult>
  role?: "tech" | "owner"
  /** where the walk starts; `day` and `week` are the walkthrough's older names for the two first tabs */
  start?: Screen | { at: "day" } | { at: "week" }
  /** open a sheet at the start (a story) */
  startSheet?: CreateKind | "menu"
  /** a customer already chosen when a sheet opens (a story) */
  startCustomer?: string
}

const ok = async () => ({ ok: true as const })

export function FieldApp({ stops: initial, day, now, photos = [], addPhoto, role = "tech", start = { at: "tab", tab: "day" }, startSheet, startCustomer }: FieldAppProps) {
  const [stops, setStops] = useState(initial)
  const [screen, setScreen] = useState<Screen>(start.at === "day" ? { at: "tab", tab: "day" } : start.at === "week" ? { at: "tab", tab: "schedule" } : (start as Screen))
  const [sent, setSent] = useState<string[]>([])
  const [notice, setNotice] = useState("")
  const [sheet, setSheet] = useState<CreateKind | "menu" | null>(startSheet ?? null)
  const [who, setWho] = useState("me")
  const [query, setQuery] = useState("")
  const [stage, setStage] = useState<string[]>([])
  const [custQuery, setCustQuery] = useState("")
  const [customerId, setCustomerId] = useState<string | undefined>(startCustomer)
  const [service, setService] = useState("turn-on")
  const [pick, setPick] = useState<DayTimePick>(NO_PICK)
  const [lines, setLines] = useState<QuoteLine[]>([])
  const [channel, setChannel] = useState<"text" | "email">("text")
  const [quoteSent, setQuoteSent] = useState(false)
  const [fresh, setFresh] = useState<NewCustomerValue>({ name: "", mobile: "", street: "" })
  // a visit the walk opens directly is already underway: its bar says Mark done
  const direct = start.at === "visit" ? start.id : undefined
  const today = myDay(stops, day)
  const find = (id: string) => stops.find((s) => s.id === id)!
  const update = (id: string, over: Partial<FieldStop>) => setStops((all) => all.map((s) => (s.id === id ? { ...s, ...over } : s)))
  const tab = (t: AppTab) => setScreen({ at: "tab", tab: t })
  const open = (id: string) => (setNotice(""), setScreen({ at: "visit", id }))
  const customer = CUSTOMERS.find((c) => c.id === customerId)
  const results = CUSTOMERS.filter((c) => `${c.name} ${c.line}`.toLowerCase().includes(custQuery.trim().toLowerCase()))
  const base = PRICE[service] ?? 0
  const total = base + lines.reduce((n, l) => n + Number(l.amount.replace(/\D/g, "")), 0)
  const closeSheet = () => (setSheet(null), setPick(NO_PICK), setCustomerId(undefined), setCustQuery(""), setLines([]), setQuoteSent(false))
  const whoDays = who === "me" && role === "owner" ? myWeek([], day) : myWeek(stops, day)
  const nav = { onTab: tab, onCreate: () => setSheet("menu") }
  const find1 = (name: string) => name.split(" ")[0]

  const sheets = (
    <>
      <FieldSheet open={sheet === "menu"} onOpenChange={(o) => !o && setSheet(null)} title="Create">
        <QuickCreate onPick={(k) => setSheet(k)} />
      </FieldSheet>
      <FieldSheet
        open={sheet === "book"}
        onOpenChange={(o) => !o && closeSheet()}
        title="Book a job"
        primary={{ label: customer ? `Book and text ${find1(customer.name)}` : "Book and text", disabled: !customer || !pick.day, onClick: () => (console.info("book", customerId, service, pick), closeSheet()) }}
      >
        <BookJobSheet query={custQuery} onQuery={setCustQuery} results={results} customer={customer} onCustomer={setCustomerId} onClearCustomer={() => setCustomerId(undefined)} services={SERVICES} service={service} onService={setService} offers={OFFERS} day={pick} onDay={setPick} onNewCustomer={() => setSheet("customer")} />
      </FieldSheet>
      <FieldSheet
        open={sheet === "quote"}
        onOpenChange={(o) => !o && closeSheet()}
        title="Send a quote"
        primary={quoteSent ? { label: "Open quote", onClick: closeSheet } : { label: channel === "text" ? "Send by text" : "Send by email", disabled: !customer, onClick: () => (console.info("quote", customerId, service, lines), setQuoteSent(true)) }}
      >
        {customer ? (
          <QuoteSheet
            customer={customer}
            services={SERVICES}
            service={service}
            onService={setService}
            lines={[{ id: "base", name: SERVICES.find((s) => s.value === service)!.label, amount: money(base) }, ...lines]}
            onAddLine={(name, amount) => setLines((l) => [...l, { id: `l${l.length}`, name, amount: money(amount) }])}
            onRemoveLine={(id) => id !== "base" && setLines((l) => l.filter((x) => x.id !== id))}
            total={money(total)}
            channel={channel}
            channels={{ text: "(303) 555-0101", email: "amy@example.com" }}
            onChannel={setChannel}
            sent={quoteSent}
          />
        ) : (
          <BookJobSheet query={custQuery} onQuery={setCustQuery} results={results} onCustomer={setCustomerId} onClearCustomer={() => undefined} services={[]} service="" onService={() => undefined} offers={[]} day={NO_PICK} onDay={() => undefined} />
        )}
      </FieldSheet>
      <FieldSheet open={sheet === "customer"} onOpenChange={(o) => !o && closeSheet()} title="New customer" primary={{ label: "Add customer", disabled: !fresh.name.trim() || !fresh.mobile.trim() || !fresh.street.trim(), onClick: closeSheet }}>
        <NewCustomerSheet value={fresh} onChange={setFresh} />
      </FieldSheet>
    </>
  )

  const screenEl = (() => {
    if (screen.at === "inbox") return <InboxScreen items={INBOX} onBack={() => tab("more")} />
    if (screen.at === "jobs") {
      const rows = JOBS.filter((j) => (stage.length === 0 || stage.includes(j.filters.stage!)) && `${j.title} ${j.line}`.toLowerCase().includes(query.trim().toLowerCase()))
      return (
        <FieldShell header={<FieldHeader title="Jobs" back={{ label: "More", onBack: () => tab("more") }} />}>
          <PhoneList rows={rows} query={query} onQuery={setQuery} placeholder="Search jobs" filters={JOB_FILTERS.map((f) => ({ ...f, value: stage }))} onFilter={(_, v) => setStage(v)} emptyTitle="No jobs match." />
        </FieldShell>
      )
    }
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
          onMyWay={async () => (console.info("on my way", stop.id), setSent((s) => [...s, stop.id]), { ok: true as const })}
          onMarkDone={() => (console.info("mark done", stop.id), update(stop.id, { done: true }), setScreen({ at: "paid", id: stop.id }))}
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
          onPay={async (choice, reference) => {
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
    if (screen.tab === "schedule") return <MyWeekScreen days={whoDays} {...nav} {...(role === "owner" ? { people: PEOPLE, who, onWho: setWho } : {})} />
    if (screen.tab === "customers") {
      const rows = CUSTOMERS.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase())).map((c) => ({ id: c.id, title: c.name, line: c.line.split(" · ")[1] }))
      return (
        <FieldShell header={<FieldHeader title="Customers" door={<HeaderButtons onCreate={nav.onCreate} />} />} tabs={<AppTabBar current="customers" onTab={tab} />}>
          <PhoneList rows={rows} query={query} onQuery={setQuery} placeholder="Search customers" emptyTitle="No customers match." />
        </FieldShell>
      )
    }
    if (screen.tab === "more") {
      const person = role === "owner" ? { name: "Ryan Garner", email: "ryan@trailheadirrigation.com", role } : { name: "Tech Two", email: "tech@trailheadirrigation.com", role }
      return <MoreScreen person={person} unread onOpen={(r) => (r === "inbox" ? setScreen({ at: "inbox" }) : r === "jobs" ? setScreen({ at: "jobs" }) : undefined)} {...nav} />
    }
    return <MyDayScreen day={today} now={now} sent={sent} notice={notice || undefined} onOpen={open} onMyWay={async (id) => (console.info("on my way", id), setSent((s) => [...s, id]), { ok: true as const })} {...nav} />
  })()

  return (
    <>
      {screenEl}
      {sheets}
    </>
  )
}
