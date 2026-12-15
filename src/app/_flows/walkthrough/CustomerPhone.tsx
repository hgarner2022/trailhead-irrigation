"use client"

import { useEffect, useReducer, useRef, useState, type MouseEvent, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { andrea, TODAY } from "@/app/(account)/account/_screens/account-fixtures"
import { DetailsScreen } from "@/app/(account)/account/_screens/DetailsScreen"
import { HomeScreen } from "@/app/(account)/account/_screens/HomeScreen"
import { ReceiptScreen } from "@/app/(account)/account/_screens/ReceiptScreen"
import { VisitScreen } from "@/app/(account)/account/_screens/VisitScreen"
import { VisitsScreen } from "@/app/(account)/account/_screens/VisitsScreen"
import { PassPageScreen } from "@/app/(account)/account/pass/_screens/PassPageScreen"
import { withInspection } from "@/app/(account)/account/pass/_screens/pass-page-model"
import type { TimingPreference } from "@/lib/admin/types"
import { PayFlow } from "@/app/(checkout)/pay/[invoiceId]/_screens/PayFlow"
import { billOf, demoPass, passFor, offers, receiptOf, RENEWAL, renewalFields } from "./walk-data"
import { jobFromBooking, jobFromPass } from "./walk-jobs"
import { AccountNotFound } from "@/app/(account)/account/_screens/AccountNotFound"
import { bookingProps, checkoutLoading, detailsScene, emptyHome, homeScene, listScene, Nav, oldLink, passScene, payLoading, payOld, visitScene } from "./PhoneScenes"
import { knownAfter } from "./known-after"
import { defaultSituation } from "./situations"
import { SIGNED_SITS, signedProps } from "./signed-in-walk"
import { PaidThanks } from "@/app/(checkout)/pay/[invoiceId]/_screens/PaidThanks"
import { accountReducer, initialAccount } from "../account-flow"
import { ContactPreference, type ContactChannel } from "./ContactPreference"
import { classifyHref, STEPS, stepOf, type StepKey, type Target, type Where } from "./routes"
import { allMessages, DEFAULT_FACTS, invoiceMessages, type TextFacts } from "./walk-texts"
import { PhoneInbox } from "./PhoneInbox"
import { MarketingSwitches } from "@/app/(account)/account/_screens/MarketingSwitches"
import { MARKETING_MAIL, readChoice, writeChoice } from "./marketing-choice"
import { clearSent, sentFrom, writeSent } from "./request-bridge"
import { QuoteWalk, WALK_NO_DEPOSIT } from "./QuoteWalk"
import { QuoteScreen } from "@/app/(checkout)/quote/_screens/QuoteScreen"
import { BookingForm, type Booked } from "@/app/(booking)/booking/_screens/BookingForm"
import type { Way } from "./receipt-data"
import { ReceiptsStep } from "./ReceiptsStep"
import { Plain } from "./Plain"
import { LiveScreen } from "./LiveScreens"

/** The day each "When is it bought?" choice is set on (nothing is sent). */
const BUY_DATES: Record<string, string> = { april: "2027-04-14", january: "2027-01-12", july: "2027-07-14", october: "2027-10-12", december: "2027-12-14", website: "2027-08-10" }
// The customer side, one clickable walk of one customer's whole life (docs/plans/2026-11-19-prototype-walkthrough-spec.md, section 7). The real screens run over fixtures; a link to another of them opens it here. Nothing is sent.
const START_HREF: Partial<Record<StepKey, string>> = { account: "/account", list: "/account/visits", details: "/account/details" }
/** The customer's phone: the real screens at their own width, with no frame of its own. When it sits in the presentation's frame it reports the lit step and obeys Back, Next, a step and Start over by message. */
export function CustomerPhone({ start = "book", situations }: { start?: Where; situations?: Record<string, string> }) {
  const [run, setRun] = useState(0)
  return <Run key={run} start={start} situations={situations} onStartOver={() => setRun((n) => n + 1)} />
}

function Run({ start, situations, onStartOver }: { start: Where; situations?: Record<string, string>; onStartOver: () => void }) {
  const [s, dispatch] = useReducer(accountReducer, undefined, initialAccount)
  const [where, setWhere] = useState<Where>(start)
  const [placeholder, setPlaceholder] = useState<{ title: string; path: string } | null>(null)
  const [booked, setBooked] = useState<(Booked & { visitId: string }) | null>(null)
  // a Season Pass bought in the walk: the zones it was bought at and the day it was bought on (the "When is it bought?" situation's own day), read by the Season Pass step
  const [passBought, setPassBought] = useState<{ zones: number; on: string } | null>(null)
  const [channel, setChannel] = useState<ContactChannel>("both")
  // Tips and offers by email are ON from the start: an account only exists once someone has booked, and the booking is the opt-in (no box). Details withdraws it, so does the unsubscribe link. The admin walkthrough reads the same choice.
  const [marketing, setMarketing] = useState<{ email: boolean; text: boolean }>(() => {
    writeChoice({ email: true, emailSource: "booking form" })
    // a request sent from the booking form on an earlier run is forgotten with the rest
    clearSent()
    return { email: true, text: false }
  })
  // Tips and offers by email: given by booking, withdrawn by the Details switch or the unsubscribe link, each written to the consent history with where it happened. Marketing texts do not exist.
  const choose = (kind: "email", on: boolean, source: "booking form" | "account" | "unsubscribe link") => {
    setMarketing((m) => ({ ...m, [kind]: on }))
    writeChoice({ ...readChoice(), [kind]: on, emailSource: source })
    if (source !== "booking form") setNotice(`Tips and offers by email ${on ? "on" : "off"}`)
  }
  const [bookRun, setBookRun] = useState(0)
  // A booking link opened from any screen of the account is the signed-in short path; only the Book a visit step's own "Who is booking?" toggle (and the logged-out start) shows the first-time form
  const [bookSigned, setBookSigned] = useState(false)
  const [liveRun, setLiveRun] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const [way, setWay] = useState<Way>("card")
  // Prototype only: a situation per step, chosen outside the phone (`situations.ts`)
  const [sit, setSit] = useState<Record<string, string>>(situations ?? {})
  // Try again on an error screen: the step goes back to its usual screen
  const back = (step: string) => setSit((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== step)))
  // a tap on a service card on Home opens the booking with that service chosen
  const [bookService, setBookService] = useState<string | null>(null)
  // the website's Season Pass button (the page, the calculator, a link): the booking form's pass path with the pass chosen and the calculator's zones, never a form of its own
  // the July inspection added on the pass page: its day or its timing, shown on the page
  const [inspection, setInspection] = useState<{ day: string } | { preference: TimingPreference } | null>(null)
  const [viaWebsite, setViaWebsite] = useState<{ zones?: number } | null>(null)
  const sitOf = (step: StepKey) => sit[step] ?? defaultSituation(step)
  const payCard = sitOf("pay") === "saved" ? "saved" : "none"
  const fresh = useRef(start === "sign-in" || start === "empty")
  const facts: TextFacts = booked ? { service: booked.service.toLowerCase(), day: booked.day, start: booked.start, street: booked.street, town: booked.town, firstName: booked.firstName, visitId: booked.visitId } : DEFAULT_FACTS
  const pref = booked?.channel ?? channel
  const accountPage = s.route.page
  const go = (target: Target, href: string) => {
    setNotice(null)
    switch (target.where) {
      case "outside":
        return setNotice(href.startsWith("tel:") || href.startsWith("mailto:") ? "That link calls or emails Trailhead. It does nothing in the prototype." : "That link leaves the prototype.")
      case "placeholder":
        setPlaceholder({ title: target.title, path: target.path })
        return setWhere("placeholder")
      case "account":
        dispatch({ type: "nav", href: target.href })
        return setWhere(fresh.current && target.href === "/account" ? "empty" : "account")
      case "book":
        setBookRun((n) => n + 1)
        setBookSigned(true)
        setBookService(target.service ?? null)
        return setWhere("book")
      case "buypass":
        setBookRun((n) => n + 1)
        setViaWebsite({ zones: target.zones })
        return setWhere("buypass")
      case "sign-in":
      case "card-updated":
      case "season-pass-page":
        setLiveRun((n) => n + 1)
        return setWhere(target.where)
      default:
        return setWhere(target.where)
    }
  }
  const open = (href: string) => go(classifyHref(href), href)
  const catchLinks = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as HTMLElement).closest("a[href]")
    const href = a?.getAttribute("href")
    if (!href || href.startsWith("#")) return
    e.preventDefault()
    e.stopPropagation()
    // the website's front page ("Leave" on the booking form, the logo): the prototype has no website, so it goes back to the walk's first step
    if (href === "/") return jump(STEPS[0]!.key)
    open(href)
  }

  const actions = {
    onReschedule: async (id: string, day: string) => (dispatch({ type: "reschedule", visitId: id, day, start: s.times[id] ?? "10:30" }), { ok: true as const }),
    onRescheduleTime: async (id: string, pick: { day: string; start: string }) => (dispatch({ type: "reschedule", visitId: id, day: pick.day, start: pick.start }), { ok: true as const }),
    onCancel: async (id: string) => (dispatch({ type: "cancel", visitId: id }), { ok: true as const }),
  }
  const route = s.route
  const invoice = s.jobs.flatMap((j) => j.invoices).find((i) => route.page === "pay" && i.id === route.invoiceId)
  const shown = route.page === "visit" ? s.jobs.find((j) => j.visits.some((v) => v.id === route.id)) : undefined
  const bill = billOf(invoice, payCard)
  // every visit has the open days and times, so a visit booked in the walk is moved with a time like the seeded one
  const openDays = Object.fromEntries(s.jobs.flatMap((j) => j.visits).map((v) => [v.id, offers.v1]))
  // the soonest visit still ahead (the one Home leads with), else the newest: where the "A visit" step opens
  const upcoming = s.jobs.flatMap((j) => j.visits).filter((v) => v.status === "scheduled" && v.scheduledOn).sort((a, b) => a.scheduledOn!.localeCompare(b.scheduledOn!))
  const aVisitHref = `/account/visits/${(upcoming[0] ?? s.jobs.flatMap((j) => j.visits)[0])?.id ?? "v1"}`
  const withNav = (el: ReactNode, at: string) => <Nav at={at}>{el}</Nav>
  const accountBody = () => {
    switch (route.page) {
      case "visits":
        return listScene(sitOf("list")) ?? withNav(<VisitsScreen customer={andrea} jobs={s.jobs} today={TODAY} times={s.times} />, "/account/visits")
      case "details":
        return detailsScene(sitOf("details")) ?? withNav(
          <>
            <DetailsScreen customer={andrea} onUpdateCard={() => open("/account/pass/card-updated")} />
            <div className="mx-auto max-w-3xl pb-10 container-padding-x">
              <ContactPreference value={channel} onChange={setChannel} name="details-preference" />
              <MarketingSwitches email={marketing.email} onEmail={(on) => choose("email", on, "account")} />
            </div>
          </>,
          "/account/details",
        )
      case "visit":
        // the preference text's link opens the Fall blowout that still has no day (a Season Pass visit); any other id this walk does not hold is the page that says so
        return visitScene(sitOf("visits")) ?? (shown ? withNav(<VisitScreen customer={andrea} job={shown} visitId={route.id} today={TODAY} times={s.times} offers={offers.v1} days={[]} {...actions} />, "/account/visits") : route.id === "v2" ? visitScene("asking") : withNav(<AccountNotFound />, "/account/visits"))
      case "pay":
        if (sitOf("pay") === "old") return payOld
        if (sitOf("pay") === "loading") return payLoading
        return <PayFlow key={sitOf("pay")} bill={sitOf("pay") === "paid" ? { ...bill, status: "paid" as const, paidOn: TODAY } : bill} email="andrea.dalton@example.com" onPaid={() => dispatch({ type: "pay" })} />
      case "paid":
        return <PaidThanks invoiceId="inv_1" />
      case "receipt":
        return withNav(<ReceiptScreen receipt={receiptOf} />, "/account/visits")
      default:
        return homeScene(sitOf("account")) ?? withNav(<HomeScreen customer={andrea} jobs={s.jobs} today={TODAY} pass={passFor(s.jobs, passBought?.zones)} times={s.times} offers={openDays} {...actions} />, "/account")
    }
  }

  // the booking form, in the three places the walk uses it: a new address, the same address again, and the Season Pass
  const form = (which: "book" | "again" | "buypass") => {
    const signed = which === "book" && (bookSigned || SIGNED_SITS.has(sitOf("book")))
    const passEntry = viaWebsite ?? (sitOf("buypass") === "website" ? { zones: 8 } : undefined)
    const props = which === "buypass" ? { today: BUY_DATES[sitOf("buypass")] ?? BUY_DATES.april, ...signedProps("signed", "season-pass"), passEntry } : signed ? signedProps(SIGNED_SITS.has(sitOf("book")) ? sitOf("book") : "signed", bookService) : bookingProps(sitOf("book"))
    return (
      <BookingForm
        key={`${which}-${bookRun}-${bookSigned ? "in" : ""}-${bookService ?? ""}-${sit.book ?? ""}-${sit.buypass ?? ""}-${viaWebsite ? "site" : ""}`}
        {...props}
        known={which === "book" ? () => null : knownAfter(booked)}
        onRequested={(r) => writeSent(sentFrom(r))}
        onBooked={(b) => {
          fresh.current = false
          if (which === "buypass") return
          // the booking is in the account from now on: Home, Your visits and A visit show it with the day and time picked
          const made = jobFromBooking(b)
          setBooked({ ...b, visitId: made.visitId })
          dispatch({ type: "add", job: made.job, times: made.times })
          if (b.marketing) choose("email", true, "booking form")
        }}
        onPassBooked={(p) => {
          fresh.current = false
          const on = BUY_DATES[sitOf("buypass")] ?? BUY_DATES.april
          const made = jobFromPass(p, on)
          setPassBought({ zones: p.zones, on })
          dispatch({ type: "add", job: made.job, times: made.times })
        }}
        onOpenAccount={() => open(which === "buypass" ? "/account/pass" : "/account")}
      />
    )
  }

  let body: ReactNode
  switch (where) {
    case "book":
    case "again":
    case "buypass":
      body = where === "buypass" && sitOf("buypass") === "loading" ? checkoutLoading : form(where)
      break
    case "empty":
      body = emptyHome(sitOf("empty"), () => back("empty"))
      break
    case "oldlink":
      body = oldLink(sitOf("oldlink"), () => back("oldlink"))
      break
    case "quote":
      body = sitOf("quote") === "usual" ? <QuoteWalk onOpenLink={open} /> : <QuoteScreen quote={WALK_NO_DEPOSIT} status={sitOf("quote") === "replaced" ? "replaced" : "old-link"} />
      break
    case "invoice":
      // the Pay an invoice step opens on the message that carries the pay link: a text, an email, or both, never the account
      body = <PhoneInbox key={pref} texts={invoiceMessages(facts, pref)} onLink={open} />
      break
    case "texts":
      body = <PhoneInbox texts={[...allMessages(facts, pref), ...(marketing.email ? [MARKETING_MAIL] : [])]} onLink={open} onUnsubscribe={() => choose("email", false, "unsubscribe link")} />
      break
    case "receipts":
      body = <ReceiptsStep way={way} onWay={setWay} photos={sitOf("receipts") === "nophotos" ? 0 : 2} />
      break
    case "pass":
      body = passScene(sitOf("pass")) ?? (
        <div className="bg-stone">
          {withNav(
            <>
              <PassPageScreen
                pass={inspection ? withInspection(passFor(s.jobs, passBought?.zones) ?? demoPass, inspection) : (passFor(s.jobs, passBought?.zones) ?? demoPass)}
                today={passBought?.on ?? TODAY}
                onAddInspection={(_id, choice) => (setInspection(choice ?? { preference: "recommended" }), setNotice("The July inspection is added to your pass. It is charged after the visit."))}
                onCancelVisit={async () => ({ ok: true as const })}
                onCancel={async () => ({ ok: true as const })}
                onChangePreference={() => setNotice("Saved. We will use that timing.")}
                onUpdateCard={() => open("/account/pass/card-updated")}
              />
            </>,
            "/account/pass",
          )}
        </div>
      )
      break
    case "renew":
      // the renewal email's link: the same pass path, the customer's own details filled in and the pass chosen, with the visits of the season that starts
      body = <BookingForm key={`renew-${bookRun}`} today="2027-11-16" passEntry={{ zones: RENEWAL.zones }} initial={{ fields: renewalFields }} onOpenAccount={() => open("/account/pass")} />
      break
    case "sign-in":
    case "card-updated":
    case "season-pass-page":
      body = <LiveScreen key={`${where}-${liveRun}`} which={where} onBack={() => open("/account")} onNotice={setNotice} />
      break
    case "placeholder":
      body = (
        <Plain title={placeholder?.title ?? "Your Trailhead account"} line={`${placeholder?.path ?? "That page"} is a screen the customer side does not have in this prototype.`}>
          <Button type="button" variant="outline" onClick={() => open("/account")}>Back to your Trailhead account</Button>
        </Plain>
      )
      break
    default:
      body = accountBody()
  }

  const current: StepKey | null = stepOf(where, accountPage)
  const at = current ? STEPS.findIndex((x) => x.key === current) : -1
  const jump = (key: StepKey) => {
    switch (key) {
      case "signin":
        setLiveRun((n) => n + 1)
        return setWhere("sign-in")
      case "empty":
      case "oldlink":
        setNotice(null)
        return setWhere(key)
      case "book":
      case "again":
      case "buypass":
        setNotice(null)
        setBookService(null)
        setBookSigned(false)
        setViaWebsite(null)
        setBookRun((n) => n + 1)
        return setWhere(key)
      case "texts":
        return go({ where: "texts" }, "")
      case "receipts":
        return go({ where: "receipts" }, "")
      case "quote":
        return go({ where: "quote" }, "")
      case "pass":
        return go({ where: "pass" }, "/account/pass")
      case "pay":
        return go({ where: "invoice" }, "")
      default:
        fresh.current = false
        return open(key === "visits" ? aVisitHref : START_HREF[key]!)
    }
  }

  // The presentation around the phone asks for Back, Next, a step or Start over, and is told which step is lit: derived from the screen, never held apart.
  const stepKey = current ?? "none"
  useEffect(() => {
    if (window.parent !== window) window.parent.postMessage({ walk: "state", step: stepKey, sit }, "*")
  }, [stepKey, sit])
  useEffect(() => {
    const onMessage = (e: globalThis.MessageEvent) => {
      const m = e.data as { walk?: string; cmd?: string; step?: StepKey; card?: "none" | "saved"; key?: string; fresh?: boolean } | null
      if (m?.walk !== "cmd") return
      if (m.cmd === "reset") onStartOver()
      else if (m.cmd === "payCard" && m.card) setSit((x) => ({ ...x, pay: m.card! }))
      else if (m.cmd === "situation" && m.step && m.key) {
        setSit((x) => ({ ...x, [m.step!]: m.key! }))
        // a pay situation opens the pay page itself, so the customer need not tap the link in the message first
        if (m.step === "pay") open("/pay/inv_1")
        else if (m.step !== current) jump(m.step)
      }
      else if (m.cmd === "go" && m.step) {
        // a step pressed in the list opens its usual screen, not the last Prototype only choice (a zero state)
        if (m.fresh) setSit((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== m.step)))
        jump(m.step)
      }
      else if (m.cmd === "next" && STEPS[at + 1]) jump(STEPS[at + 1]!.key)
      else if (m.cmd === "back" && at > 0) jump(STEPS[at - 1]!.key)
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  })

  return (
    <div data-slot="flow-screen" data-where={where} data-page={where === "account" ? accountPage : undefined} data-step={stepKey} onClickCapture={catchLinks} className="min-h-svh bg-cream">
      {notice && (
        <p role="status" className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-navy px-4 py-2 text-sm text-white">
          {notice}
          <button type="button" className="underline" onClick={() => setNotice(null)}>Dismiss</button>
        </p>
      )}
      {body}
          </div>
  )
}

