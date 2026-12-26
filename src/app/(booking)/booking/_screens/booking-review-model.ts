// What the booking form says about price and what it reviews, pure (docs/plans/2026-11-19-booking-form-design.md, "Words (Nov 22 2026)"). The price shows once, in the open service card, with when it is
// charged; everywhere else it is the number alone. The review step lists only what the customer gave, each row with its Change link, and one plain sentence of what happens.
import type { ContactChannel } from "@/components/blocks/ContactPreference"
import type { ReviewRow } from "@/components/blocks/BookingReview"
import type { TimingPreference } from "@/lib/admin/types"
import { DAYS_FULL, dayAtTime, type DayTimePick } from "@/lib/booking/day-time"
import type { PassPlan } from "@/lib/booking/pass-visits"
import { CARD_FOR_PASS, PASS_LINES } from "@/lib/booking/pass-words"
import { isOnFilePlace } from "@/lib/booking/account-on-file"
import { PROPERTY_MARK } from "@/lib/booking/known-address"
import { PRICE_AT_VISIT, money, type ServiceEntry } from "@/lib/booking/services"
import { seasonPassPrice } from "@/lib/season-pass"
import type { CheckoutFields } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { passReviewRows, passVisitCost } from "./booking-pass-model"
import { NO_EXTRAS, extraRows, type Extras } from "./booking-extras"
import type { FormStep } from "./booking-form-model"

export { money }

/** The card step's answer: saved, or put off ("Not now", a one-off only), or not asked yet. The stories draw Stripe's form and a saved card is always this Visa. */
export type CardChoice = "saved" | "file" | "skipped" | null
/** The stories' and the prototype's saved card; the live form names the card Stripe saved (`saved` below). */
export const CARD_SAVED = "Visa ending 4242"
export const CARD_NONE = "No card"
/**
 * "file" is the card on file, offered only after the contact step and only to the email on file (`cardToOffer`); its words are the brand and last four it was given. A saved card is `saved`, the
 * brand and last four the live form read back from the booking's own setup session ("Mastercard ending 4444"); left out (the stories) it is the sample Visa, and null (the live form could not read
 * it) is null: the screen then names no card rather than a wrong one.
 */
export const cardWords = (card: CardChoice, onFile?: string | null, saved?: string | null): string | null =>
  card === "file" && onFile ? onFile : card === "saved" ? (saved === undefined ? CARD_SAVED : saved) : CARD_NONE
/** The one line on the card step: when the card is charged, which is how a saved card is used. */
export const cardCharged = (pass: boolean) => (pass ? CARD_FOR_PASS : "Charged after the visit.")


/** The one service price for a zone count: the turn-on, the blowout or the catalogue's own per-zone rule, or a Season Pass's visits added up. Null when the catalogue has none (the visit sets it). */
export function priceFor(entry: ServiceEntry, zones: number, plan: PassPlan | null = null): number | null {
  if (entry.kind === "pass") return plan ? plan.visits.reduce((sum, v) => sum + passVisitCost(v.kind, zones, entry.passRates), 0) : seasonPassPrice(zones, false, entry.passRates)
  if (typeof entry.amount === "function") return entry.amount(zones)
  return entry.amount ?? null
}

/** "$145" for a priced service, "$145 an hour" for an hourly one (its rule); "Price set at the visit" when the catalogue has no price; nothing for a service that is only requested and for a pass, which prices each visit. */
export function priceWords(entry: ServiceEntry, zones: number, plan: PassPlan | null = null): string {
  if (entry.kind === "pass" || entry.kind === "quote") return ""
  const price = priceFor(entry, zones, plan)
  if (price === null) return PRICE_AT_VISIT
  if (entry.hourly && entry.rule) return entry.rule
  return `${money(price)}`
}

/** The phone in the way it is read back: "(970) 555-0123". */
export function phoneWords(phone: string): string {
  const d = phone.replace(/\D/g, "").slice(-10)
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : phone
}

/** What happens when the button is pressed, in one plain sentence per channel. A request says only what we do with the contact the customer gave, never when. */
export function happensWords(a: { channel: ContactChannel; phone: string; email: string; quote: boolean; callback: boolean; pass?: boolean }): string {
  const text = phoneWords(a.phone)
  if (a.quote) return "We'll use this to get back to you about your quote."
  // No open day: the one promise the day step already made, said again on Review and on Done
  if (a.callback) return DAYS_FULL
  const sent = a.channel === "text" ? `We'll text a confirmation to ${text}.` : a.channel === "email" ? `We'll email a confirmation to ${a.email}.` : "We'll text and email a confirmation."
  return a.pass ? `${PASS_LINES[0]} ${sent}` : sent
}

export const channelLine = (c: ContactChannel) => (c === "text" ? "By text" : c === "email" ? "By email" : "By text and email")

export interface ReviewInput {
  /** the season dates and timing numbers the preference words read (`seasonTiming`) */
  timing?: SeasonTiming
  service: ServiceEntry
  fields: CheckoutFields
  town: string | null
  pick: DayTimePick | undefined
  /** a Season Pass bought on a date: what it holds, the day and time of each exact visit and the preference of each other one */
  plan?: PassPlan | null
  picks?: Record<string, DayTimePick>
  prefs?: Record<string, TimingPreference>
  when: string
  callback: boolean
  channel: ContactChannel
  photos: number
  quote: boolean
  extras?: Extras
  card?: CardChoice
  /** the card on file that was offered and used */
  cardOnFile?: string | null
  /** the live form: the card Stripe saved, read back ("Visa ending 4242"), or null when it could not be read; left out in the stories */
  cardSaved?: string | null
  /** the address is a property Trailhead already has: its mark reads On file, any other New */
  onFile?: boolean
  go: (step: FormStep) => void
  /** steps the form skipped for a signed-in customer: their rows have no Change link */
  skipped?: readonly FormStep[]
}

/** The rows of the review step: only what the customer gave, each with its Change link to the step that asked. */
export function reviewRows(i: ReviewInput): ReviewRow[] {
  const f = i.fields
  const ch = (step: FormStep) => (i.skipped?.includes(step) ? undefined : () => i.go(step))
  const street = f.place?.line1 ?? f.address
  const serviceLine = [i.service.name, ...(!i.quote && i.service.perZone ? [`${f.zones} zones`] : [])].join(", ")
  const when = i.quote ? null : i.callback ? [i.when.trim() ? `No day yet. You asked for: ${i.when.trim()}` : "No day yet."] : i.pick?.day && i.pick.start ? [dayAtTime(i.pick.day, i.pick.start)] : null
  const passRows: ReviewRow[] = i.plan ? passReviewRows(i.plan, i.picks ?? {}, i.prefs ?? {}, i.go, f.zones, i.service.passRates, i.timing) : []
  const service: FormStep = i.quote ? "quote-service" : "service"
  // The zones, access, note and photos are asked on the Details step of a booking.
  const details: FormStep = "details"
  const rows: (ReviewRow | null)[] = [
    // in the order the steps asked them: address, service, its details, the day, contact, card
    { label: "Address", value: [street, `${i.town ?? ""}${i.town ? ", CO " : ""}${isOnFilePlace(f.place) ? "" : (f.place?.zip ?? "")}`.trim(), ...(i.quote ? [] : [i.onFile ? PROPERTY_MARK.onFile : PROPERTY_MARK.fresh])], onChange: ch("address") },
    { label: "Service", value: serviceLine, onChange: () => i.go(service) },
    i.quote ? null : { label: "Access", value: f.access === "yes" ? "You don't need to be there." : "You'll be there.", onChange: ch(details) },
    ...(i.quote ? [] : extraRows(i.service, i.extras ?? NO_EXTRAS, () => i.go(details))),
    i.photos > 0 ? { label: "Photos", value: `${i.photos} photo${i.photos === 1 ? "" : "s"}`, onChange: () => i.go(details) } : null,
    f.accessNote.trim() ? { label: i.quote ? "Details" : "Note", value: f.accessNote.trim(), onChange: () => i.go(details) } : null,
    when && !i.plan ? { label: "Day and time", value: when, onChange: () => i.go("day") } : null,
    ...passRows,
    { label: "Contact", value: [`${f.firstName} ${f.lastName}`.trim(), phoneWords(f.phone), f.email, channelLine(i.channel)], onChange: ch("contact") },
    i.quote || i.callback ? null : ((value) => (value ? { label: "Card", value, onChange: ch("card") } : null))(cardWords(i.card ?? null, i.cardOnFile, i.cardSaved)),
    priceWords(i.service, f.zones, i.plan ?? null) ? { label: "Price", value: priceWords(i.service, f.zones, i.plan ?? null) } : i.plan ? { label: "Season total", value: money(priceFor(i.service, f.zones, i.plan) ?? 0) } : null,
  ]
  return rows.filter((r): r is ReviewRow => r !== null)
}
