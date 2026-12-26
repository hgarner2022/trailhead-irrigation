"use client"

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { BookingReview } from "@/components/blocks/BookingReview"
import type { ContactChannel } from "@/components/blocks/ContactPreference"
import { FlowShell } from "@/components/blocks/FlowShell"
import type { PickedPhoto } from "@/components/blocks/PhotoPicker"
import { ServicePicker } from "@/components/blocks/ServicePicker"
import { fixtureCalendarDays, type DayTimeOffer, type DayTimePick } from "@/lib/booking/day-time"
import { bookingEntries } from "@/lib/booking/pass-entry"
import { askedPreferences, passPlanFor } from "@/lib/booking/pass-visits"
import { seasonTiming } from "@/lib/settings/season-windows"
import { givenConsent } from "@/lib/consent/given"
import { accessOf, emailDiffers, fixtureKnown } from "@/lib/booking/known-address"
import { signedInFields, skippedSteps } from "@/lib/booking/signed-in"
import { CATALOGUE, bookableOf, quotableOf } from "@/lib/booking/services"
import type { TimingPreference } from "@/lib/admin/types"
import { useCompany } from "@/components/blocks/company-context"
import { useServiceArea } from "@/components/blocks/service-area-context"
import { fixturePlaces } from "@/lib/places/fixture"
import { AddressStep } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-address"
import type { TypedValues } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-address-typed"
import type { CheckoutFields } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import { useCheckoutState } from "@/app/(checkout)/season-pass/checkout/_screens/use-checkout-state"
import { BookingCard } from "./booking-card"
import { BookingBooked, type BookedPass } from "./booking-booked"
import { BookingContact, TermsLine } from "./booking-contact"
import { CalendarGroups } from "./booking-day"
import { PassAddOn, QuoteDetails, ServiceDetails } from "./booking-details"
import { dayGroups, heldPicksOf, heldPrefsOf, type OffersFor } from "./booking-groups"
import { bookedPassOf, passSummaryOf, upsellPrices } from "./booking-pass-model"
import { PreferenceGroups, preferenceQuestion } from "./booking-preference"
import { LeaveDialog } from "./booking-leave"
import { StepField } from "@/components/blocks/StepField"
import { KnownAddress } from "@/components/blocks/KnownAddress"
import type { BookedVisitFacts, BookingFormProps } from "./booking-form-types"
import { enterMovesOn, liveSend, useLiveBooking } from "./use-live-booking"
import { useKnownProperty } from "./use-known-property"
import { useStepHistory } from "./use-step-history"
import { ACTIONS, CARD_NONE, CONFIRM_BOOK, CONFIRM_PASS, NO_EXTRAS, QUESTIONS, QUOTE_QUESTIONS, SEND_REQUEST, areaState, callbackMode, canContinue, cardWords, hasEntries, happensWords, problemList, reviewRows, stepTotal, stepsFor, townOf, type CardChoice, type Extras, type FormStep } from "./booking-form-model"

// The customer's booking form (docs/plans/2026-11-19-booking-form-design.md), one question per screen on the FlowShell, every heading a plain name: Address, Service, Day, Contact, Card, Review. The address is the
// type-ahead (the ZIP decides the area; a repeat customer is recognised by it alone, with no sign-in and nothing personal shown), then the service: one card per service that opens in place and holds what is
// included, zones, questions, access, a note and photos, and on a single turn-on or blowout "Upgrade to a Season Pass". Then the day as a calendar, who we reach, a card (the card on file only to the email on
// file), a review, the booked card. A service we quote is address, services, "Details" and contact with no day. Back is the browser's Back; Close asks only once something is entered. Nothing is kept before contact.

export type { Booked, BookedPassSummary, BookedPassVisit, BookingFormProps, BookingProgress, Requested } from "./booking-form-types"

const PASS_KEY = "season-pass", SINGLE_PASS = new Set(["spring-turn-on", "fall-blowout"])
const defaultOffers: OffersFor = (_k, m, _t, from, until) => fixtureCalendarDays(m, from, until)

export function BookingForm({ catalogue = CATALOGUE, seasonPass, today = "2027-04-14", initial = {}, offersFor = defaultOffers, known = fixtureKnown, signedIn = null, passEntry, serviceEntry = false, places = fixturePlaces, prototype = false, onBooked, onPassBooked, onRequested, onOpenAccount, onStep, onBook, onBookPass, onRequest, timing: givenTiming, cardSlot, photosOff = false, onEmail, onSlotTaken }: BookingFormProps) {
  const company = useCompany(), area = useServiceArea()
  const [fields, dispatch] = useCheckoutState({ today, serviceArea: area, ...(signedIn ? signedInFields(signedIn) : {}), ...(passEntry?.zones ? { zones: passEntry.zones } : {}), ...initial.fields })
  const [quote, setQuote] = useState(initial.quote ?? Boolean(initial.service && quotableOf(catalogue).some((e) => e.key === initial.service))) // `?service=lights` is a request, never "Booked" with nothing sent
  const [serviceKey, setServiceKey] = useState<string | null>(initial.service ?? (passEntry ? PASS_KEY : null))
  // The customer turned a single turn-on or blowout into the pass: the single's key, so turning it off goes back.
  const [upsellFrom, setUpsellFrom] = useState<string | null>(initial.upsellFrom ?? null)
  // The season dates are the catalogue's own bookable dates, the timing numbers Settings' (src/lib/settings/season-windows.ts): one reader for the whole form.
  const timing = useMemo(() => givenTiming ?? seasonTiming({ services: catalogue, seasonPass }), [catalogue, seasonPass, givenTiming])
  const lists = useMemo(() => ({ bookable: bookingEntries(bookableOf(catalogue), today, timing), quotable: quotableOf(catalogue) }), [catalogue, today, timing])
  const service = [...lists.bookable, ...lists.quotable].find((e) => e.key === serviceKey) ?? null
  const plan = useMemo(() => (service?.kind === "pass" ? passPlanFor(today, fields.inspection, timing) : null), [service, today, fields.inspection, timing])
  // A signed-in customer starts at Service (after it when the service is chosen), never asked what the account holds (lib/booking/signed-in.ts); with no property on file the form opens on the address.
  // From the website's Season Pass button the pass is chosen already, so the Service step is never asked (`passEntry`); the same from a service's own Book Online or quote button (`serviceEntry`), while the form offers that service.
  const entered = Boolean(passEntry) || (serviceEntry && [...lists.bookable, ...lists.quotable].some((e) => e.key === initial.service))
  const skips: readonly FormStep[] = [...skippedSteps(Boolean(signedIn), service, quote, Boolean(signedIn?.property.card)), ...(entered ? (["service", "quote-service"] as const) : [])]
  const [step, setStep] = useState<FormStep>(initial.step ?? (signedIn ? stepsFor(service, quote, plan, false, skips)[service && !entered ? 1 : 0]! : "address"))
  const [attempted, setAttempted] = useState(initial.attempted ?? false)
  const [presses, setPresses] = useState(initial.attempted ? 1 : 0)
  const [picks, setPicks] = useState<Record<string, DayTimePick>>(initial.picks ?? {})
  const [when, setWhen] = useState(initial.when ?? "")
  const [prefs, setPrefs] = useState<Record<string, TimingPreference>>(initial.prefs ?? {})
  const [channel, setChannel] = useState<ContactChannel>(initial.channel ?? "both")
  const [photos, setPhotos] = useState<PickedPhoto[]>(initial.photos ?? [])
  const [extras, setExtras] = useState<Extras>({ ...NO_EXTRAS, ...(signedIn?.property.controller ? { brand: signedIn.property.controller } : {}), ...initial.extras })
  const [leaving, setLeaving] = useState(initial.leaving ?? false)
  const [card, setCard] = useState<CardChoice>(initial.card ?? (signedIn?.property.card ? "file" : null))
  // Agreement to the terms is pressing Continue on the contact step: the time and the version are recorded then, source "booking" (Hannah, Nov 23 2026).
  const [termsAt, setTermsAt] = useState<string | null>(initial.termsAt ?? null)
  const [fromConfirm, setFromConfirm] = useState(false)
  // The live form makes the booking on the review step (a request for a quote on its contact step); a refusal stays there with its sentence.
  const live = useLiveBooking(Boolean(onBook), step === "done"), { savedCard, setSavedCard, answer, setAnswer, slotTaken, setSlotTaken } = live
  const [addressTyped, setAddressTyped] = useState(false)
  const [typed, setTyped] = useState<TypedValues | undefined>()
  const set = <K extends keyof CheckoutFields>(field: K, value: CheckoutFields[K]) => dispatch({ type: "set", field, value })
  const town = townOf(fields)
  // A repeat customer is recognised by the address alone (Hannah, Nov 23 2026): nothing personal is shown, the yard's zone count and controller prefill, and the card on file is offered on the card step to the email on file only.
  const { property, welcomeName, offered, otherCard, setOtherCard, prefillOnce } = useKnownProperty({ place: fields.place, email: fields.email, known: signedIn ? () => signedIn.property : known, other: initial.other, contactStep: step === "contact" && !quote, fields, setField: (f, v) => set(f, v), onEmail })
  const cardNow: CardChoice = card === "file" && !offered ? null : card
  const first = useRef(true)
  const groups = useMemo(() => dayGroups({ service, plan, today, town, zones: fields.zones, offersFor, timing }), [service, plan, today, town, fields.zones, offersFor, timing])
  const heldPicks = heldPicksOf(groups, picks)
  const heldPrefs = heldPrefsOf(plan, heldPicks, prefs, timing)
  const answers = { service, fields, addressTyped, typed, picks: heldPicks, offers: Object.fromEntries(groups.map((g) => [g.key, g.offers as DayTimeOffer[]])), when, prefs: heldPrefs, area }
  const valid = canContinue(step, answers)
  // No open day is known only once the service has an address to ask days for; before that the counter follows the booking's own steps ("Step 1 of 7").
  const callback = !quote && Boolean(service && town) && callbackMode(answers)
  const steps = stepsFor(service, quote, plan, callback, skips)
  const at = steps.indexOf(step)
  const done = step === "done"
  // Pressing Continue on the contact step agrees to the terms; a signed-in customer agreed already, except to a Season Pass's, said above Reserve.
  const termsHere = (step === "contact" && !quote) || (step === "confirm" && Boolean(signedIn) && service?.kind === "pass")
  const total = stepTotal(steps)
  const pick = heldPicks.visit
  const street = fields.place?.line1 ?? fields.address
  const problems = attempted && !valid ? problemList(step, answers) : []
  const dirty = hasEntries({ service, fields, when, photos: photos.length, signedIn: Boolean(signedIn) })
  // One browser-history entry per step: the phone's Back button goes to the previous step and never out of the form.
  const history = useStepHistory(step, setStep, done)
  const go = (to: FormStep) => {
    setAttempted(false)
    history.push(to)
  }
  // A Change link on the review step: the step opens with the answer in it, and Continue returns to the review (GOV.UK check answers). Changing the address or the service changes what comes after it, so those
  // go on step by step.
  const change = (to: FormStep) => {
    setFromConfirm(to !== "address" && to !== "service" && to !== "quote-service")
    go(to)
  }
  useEffect(() => {
    onStep?.({ step, steps, quote, service, address: street, town, zones: fields.zones, firstName: fields.firstName, email: fields.email, pick, passPicks: plan ? heldPicks : {} })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, serviceKey, quote])
  const heading = (done ? (quote || callback ? "Request sent" : "Booked") : step === "preference" && plan ? preferenceQuestion(askedPreferences(plan)) : ((quote ? QUOTE_QUESTIONS[step] : undefined) ?? QUESTIONS[step])) as string
  useEffect(() => {
    const before = document.title
    document.title = done ? `${heading} | Trailhead Lawn & Irrigation` : `${heading} Step ${at + 1} of ${total} | Book Online | Trailhead Lawn & Irrigation`
    return () => void (document.title = before)
  }, [heading, at, total, done])
  useEffect(() => {
    if (step === "confirm") setFromConfirm(false)
    // Back from Need a quote? lands on the bookable service step: the form is a booking again, so the counter and Continue follow the booking's steps.
    if (step === "service" && quote) setQuote(false)
    if (first.current) return void (first.current = false)
    window.scrollTo?.(0, 0)
    document.getElementById("flow-heading")?.focus({ preventScroll: true })
  }, [step])
  // A Continue that could not pass puts focus on the first field that is wrong (its message is under it; there is no summary box), or on the question when no field can take it.
  useEffect(() => {
    if (presses === 0 || valid) return
    const surface = document.querySelector("[data-slot=flow-surface]")
    const first = problemList(step, answers)[0]
    ;((first && surface?.querySelector<HTMLElement>(first.field)) ?? document.getElementById("flow-heading"))?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presses])
  useEffect(() => {
    if (step === "done" && quote && service) onRequested?.({ serviceKey: service.key, serviceName: service.name, firstName: fields.firstName, lastName: fields.lastName, phone: fields.phone, email: fields.email, channel, street: street || "", town: town ?? "", words: fields.accessNote.trim(), photos })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])
  useEffect(() => {
    if (step === "done" && !quote && !callback && service && pick?.day && pick.start) onBooked?.({ service: service.name, zones: fields.zones, day: pick.day, start: pick.start, street: street || "480 Briggs St", town: town ?? "Erie", firstName: fields.firstName || "Andrea", email: fields.email, phone: fields.phone, channel, photos: photos.length, marketing: service.kind !== "pass" && !signedIn, card: cardWords(cardNow, offered) ?? CARD_NONE, onFile: Boolean(property), emailDiffers: emailDiffers(property, fields.email), consent: givenConsent("booking", termsAt ?? new Date().toISOString(), { pass: service.kind === "pass" || Boolean(signedIn) }) })
    if (step === "done" && !quote && !callback && service?.kind === "pass" && plan) onPassBooked?.(passSummaryOf(plan, heldPicks, heldPrefs, { zones: fields.zones, street: street || "", town: town ?? "Erie", firstName: fields.firstName, email: fields.email, phone: fields.phone, channel, card: cardWords(cardNow, offered) ?? CARD_NONE }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])
  const next = () => {
    if (!valid) {
      setAttempted(true)
      return setPresses((n) => n + 1)
    }
    const taken = (message: string) => (setPicks({}), setSlotTaken(message), onSlotTaken?.(), go("day")) // a time taken a moment ago: back to the day step, the offers asked again, the sentence there (the checkout's "slot-taken")
    if (onBook && (step === "confirm" || (step === "contact" && quote))) return void live.press(!service ? null : liveSend({ service, fields, pick, plan, picks: heldPicks, prefs: heldPrefs, channel, extras, card: cardNow, termsAt, photos: photosOff ? [] : photos, quote, callback, when, onBook, onBookPass, onRequest }), (r) => (setAnswer(r), setPhotos((p) => p.slice(0, r.photos ?? p.length)), go("done")), taken)
    if (stripeForm) return // Stripe's own form saves the card and moves on; this step has no Continue
    if (termsHere) setTermsAt(new Date().toISOString())
    // The yard's non-sensitive facts of a property on file prefill once: the zone count and the controller.
    if (step === "address")
      prefillOnce((p, access) => {
        if (p.zones) set("zones", p.zones)
        if (fields.access === null) set("access", access)
        if (p.controller) setExtras((x) => ({ ...x, brand: x.brand || p.controller! }))
      })
    // An email that is no longer the one on file takes the card on file away: the card step asks again, as for a new customer.
    if (step === "contact" && card === "file" && !offered) {
      setCard(null)
      return go("card")
    }
    if (step === "card") setCard(offered && !otherCard ? "file" : "saved")
    go(fromConfirm ? "confirm" : steps[Math.min(at + 1, steps.length - 1)]!)
  }
  const skipCard = () => {
    setCard("skipped")
    go(steps[Math.min(at + 1, steps.length - 1)]!)
  }
  const back = () => {
    setAttempted(false)
    if (!history.back()) setStep(steps[Math.max(at - 1, 0)]!)
  }
  // A service chosen by pressing its card; the chosen card pressed again is null (the choice removed). The answers that are about the visit start over, the ones about the yard stay.
  const choose = (key: string | null) => {
    if (key === serviceKey) return setServiceKey(null)
    setServiceKey(key)
    setUpsellFrom(null)
    if (key !== serviceKey) {
      setPicks({})
      setPrefs({})
      setExtras(NO_EXTRAS)
    }
  }
  // "Upgrade to a Season Pass": the same address and answers, down the pass path; turned off, back to the single visit.
  const makePass = (on: boolean) => {
    setPicks({})
    setPrefs({})
    if (on) {
      setUpsellFrom(serviceKey)
      setServiceKey(PASS_KEY)
    } else {
      setServiceKey(upsellFrom)
      setUpsellFrom(null)
    }
  }
  const startQuote = () => {
    setQuote(true)
    setServiceKey(null)
    go("quote-service")
  }
  const addPhotos = (p: PickedPhoto[]) => setPhotos((prev) => [...prev, ...p.filter((x) => !prev.some((y) => y.name === x.name))])
  const upsell = (key: string) => (SINGLE_PASS.has(key) && lists.bookable.some((e) => e.key === PASS_KEY) ? { on: false, onChange: makePass, prices: upsellPrices(today, fields.zones, lists.bookable.find((e) => e.key === PASS_KEY)?.passRates, timing) } : key === PASS_KEY && upsellFrom ? { on: true, onChange: makePass, prices: upsellPrices(today, fields.zones, lists.bookable.find((e) => e.key === PASS_KEY)?.passRates, timing) } : undefined)
  // Enter moves on from a one-line field or a chosen card; never from a button, a box, a textarea or the address list.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => void (enterMovesOn(e, done) && (e.preventDefault(), next()))
  const bookedPass: BookedPass | undefined = service?.kind === "pass" && plan ? { ...bookedPassOf(service.name, plan, heldPicks, heldPrefs, timing), detail: [town, `${fields.zones} zones`].filter(Boolean).join(" · ") } : undefined
  // The live card step while Stripe's form is on screen: its button saves the card and moves on, so the bar has no Continue (one primary, never an inert one); the card on file keeps Continue.
  const stripeForm = step === "card" && Boolean(cardSlot) && !(card === "saved" && savedCard !== null) && !(offered && !otherCard)
  const confirmLabel = quote || callback ? SEND_REQUEST : service?.kind === "pass" ? CONFIRM_PASS : CONFIRM_BOOK
  const label = step === "confirm" ? confirmLabel : step === "contact" && quote ? SEND_REQUEST : step === "card" && (card === "saved" || (offered && !otherCard)) ? "Continue" : (ACTIONS[step] ?? "Continue")
  // Continue is never off and no hint sits above it (Hannah, Nov 25 2026): a press with something missing puts the message under its field, focuses that field and outlines it, and the message clears as the choice is made.
  const deadEnd = step === "address" && areaState(fields.place, area) === "outside"
  const stepError = problems[0]?.message
  const details = { note: fields.accessNote, onNote: (t: string) => set("accessNote", t), photos, onAddPhotos: addPhotos, onRemovePhoto: (n: string) => setPhotos((prev) => prev.filter((p) => p.name !== n)), prototype, photosOff }
  let body: React.ReactNode
  switch (step) {
    case "service":
      body = (
        <>
          <p className="-mt-3 mb-6 text-base text-muted-foreground">How can we help?</p>
          <StepField error={stepError}><ServicePicker entries={lists.bookable} value={serviceKey} onChange={choose} onRequestQuote={(onBook && !onRequest) || lists.quotable.length === 0 ? undefined : startQuote} /></StepField>
        </>
      )
      break
    case "quote-service":
      body = <StepField error={stepError}><ServicePicker entries={lists.quotable} value={serviceKey} onChange={choose} mode="quote" /></StepField>
      break
    case "address":
      body = (
        <>
          <AddressStep state={fields} attempted={attempted} places={places} showAccess={false} onTypedChange={setAddressTyped} onTypedValues={setTyped} onType={(text) => dispatch({ type: "typeAddress", text })} onPick={(place) => dispatch({ type: "pickPlace", place })} set={set} />
          {property && <KnownAddress />}
          {deadEnd && (
            <p data-slot="address-help" className="mt-4 text-base text-muted-foreground">
              {`Not sure? Call ${company.contactName} at `}
              <a href={company.phoneTel} className="inline-flex min-h-11 items-center font-semibold text-primary-deep underline underline-offset-2">
                {company.phoneDisplay}
              </a>
              .
            </p>
          )}
        </>
      )
      break
    case "details":
      body = quote || !service ? <QuoteDetails service={service?.name} {...details} /> : <ServiceDetails service={service} plan={plan} addOn={service.kind === "pass" && <PassAddOn fields={fields} set={set} />} zones={fields.zones} onZones={(n) => set("zones", n)} access={fields.access} onAccess={(a) => set("access", a)} attempted={attempted} extras={extras} onExtras={setExtras} onFile={property ? { zones: property.zones !== null && fields.zones === property.zones, access: fields.access === accessOf(property) } : undefined} upsell={upsell(service.key)} {...details} />
      break
    case "day":
      body = <CalendarGroups error={stepError ?? slotTaken ?? undefined} groups={groups} picks={heldPicks} onPick={(k, p) => (setSlotTaken(null), setPicks((prev) => ({ ...prev, [k]: p })))} note={when} onNote={setWhen} />
      break
    case "preference":
      body = plan && <PreferenceGroups timing={timing} visits={askedPreferences(plan)} prefs={heldPrefs} onPref={(k, p) => setPrefs((prev) => ({ ...prev, [k]: p }))} />
      break
    case "card":
      body = <BookingCard saved={card === "saved" && savedCard !== null} savedWords={savedCard ?? undefined} pass={service?.kind === "pass"} onSkip={skipCard} onFile={offered ?? undefined} other={otherCard} onOther={setOtherCard} prototype={prototype} slot={cardSlot?.({ email: fields.email, firstName: fields.firstName, lastName: fields.lastName, onSaved: (words) => { setCard("saved"); setSavedCard(words ?? null); go(fromConfirm ? "confirm" : steps[Math.min(at + 1, steps.length - 1)]!) } })} />
      break
    case "contact":
      body = (
        <>
          <BookingContact
            fields={fields}
            set={set}
            channel={channel}
            onChannel={setChannel}
            attempted={attempted} welcome={welcomeName}
          />
          {quote && <p data-slot="quote-happens" className="mt-8 text-base text-foreground">{happensWords({ channel, phone: fields.phone, email: fields.email, quote: true, callback: false })}</p>}{quote && live.error && <p role="alert" data-slot="book-error" className="mt-4 text-base font-semibold text-destructive">{live.error}</p>}
        </>
      )
      break
    case "confirm":
      body = service && <>{live.error && <p role="alert" data-slot="book-error" className="mb-4 text-base font-semibold text-destructive">{live.error}</p>}<BookingReview rows={reviewRows({ timing, service, fields, town, pick, plan, picks: heldPicks, prefs: heldPrefs, when, callback, channel, photos: photos.length, quote, extras, card: cardNow, cardOnFile: offered, cardSaved: savedCard, onFile: Boolean(property), skipped: skips, go: change })} happens={happensWords({ channel, phone: fields.phone, email: fields.email, quote, callback, pass: service.kind === "pass" })} /></>
      break
    default:
      body = <BookingBooked service={service?.name ?? "Visit"} where={[street, town].filter(Boolean).join(", ")} channel={channel} phone={fields.phone} email={fields.email} pick={quote || callback ? undefined : pick} photos={photos.length} callback={callback} quote={quote} onOpenAccount={onOpenAccount} pass={bookedPass} card={(answer?.card ?? cardWords(cardNow, offered, savedCard)) || undefined} visits={onBook ? (answer?.visits ?? ([] as BookedVisitFacts[])) : undefined} />
  }

  return (
    <div onKeyDown={onKeyDown}>
      <FlowShell question={heading} step={Math.min(at + 1, total)} total={total} onBack={back} onNext={next} nextLabel={label} legal={termsHere ? <TermsLine terms={service?.kind === "pass" ? "season-pass" : "booking"} /> : undefined} hideNext={stripeForm} done={done} onClose={dirty && !done ? () => setLeaving(true) : undefined}>
        {body}
      </FlowShell>
      <LeaveDialog open={leaving} onOpenChange={setLeaving} />
    </div>
  )
}
