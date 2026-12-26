// What Home offers a customer with nothing coming up (Ryan, Nov 30 2026: an account Home with nothing booked advertises his services instead of an empty card).
// Pure, no React. In: today, the booking catalogue (src/lib/booking/services.ts over the Settings rows), the customer's jobs and their newest pass. Out: the offer cards
// in order (at most three) and whether the Season Pass sell card shows. Every word on a card is the catalogue's own: the service's name, the first sentence of what a
// visit includes, and its price rule. Nothing is offered while a visit is coming up (Home then shows that visit), or while a visit waits for a day.
//
// The season: a service with bookable dates in Settings is in season inside them (`inBookableWindow`); without dates the months are the marketing hero's
// (`heroSeason` in src/components/sections/Hero.tsx): the spring turn-on March to May, the fall blowout September to November. Repair is offered all year.
// A Season Pass holder is never offered the turn-on or the blowout (the pass holds both and renews by itself; Hannah, Nov 26 2026: no "Reserve next season" card),
// and a customer whose turn-on or blowout this year is done is not offered it again. The sell card shows for someone holding no pass who did not cancel this season's.
import { DEFAULT_TIMING, type SeasonTiming } from "@/lib/settings/season-windows"
import type { PortalCustomerType, PortalJobType } from "@/api/v1/portal/schemas"
import type { Pass } from "@/lib/admin/types"
import { includedList, type ServiceEntry } from "@/lib/booking/services"
import type { BookingKey } from "@/lib/nav"
import { inBookableWindow } from "@/lib/services-window"
import { passSeasonOn } from "@/lib/season-pass"
import { portalTimeline } from "@/lib/portal/timeline"
import { priceRule } from "@/components/blocks/service-card-model"
import { iconFor, type ServiceIconName } from "@/components/blocks/ServiceIcon"

export interface HomeOffer {
  key: BookingKey
  /** "Spring turn-on" */
  name: string
  /** the first sentence of what the visit includes: "A visit to find the fault and fix what can be fixed on the spot." */
  line: string
  /** "$145 up to 8 zones, then $10 a zone", or "$145" */
  price: string
  /** the service's own page: the whole card links to it */
  href: string
  icon: ServiceIconName
}

export interface HomeOffers {
  offers: HomeOffer[]
  /** the Season Pass sell card shows */
  sellPass: boolean
}

export interface HomeOffersInput {
  /** ISO day */
  today: string
  /** the season dates and timing numbers Settings holds (`loadSeasonTiming`), for the months in words; the seed's when absent */
  timing?: SeasonTiming
  catalogue: readonly ServiceEntry[]
  jobs: readonly PortalJobType[]
  /** the newest pass the customer holds, when Home has it */
  pass?: Pick<Pass, "status" | "season"> | null
}

export const MAX_OFFERS = 3

/** The services Home may offer, in the order it offers them: the season's visit first, then repair. Each with the page that explains it and the visit kind it is. */
const OFFERED: readonly { key: BookingKey; href: string; kind?: "turn-on" | "blowout" }[] = [
  { key: "spring-turn-on", href: "/spring-turn-on", kind: "turn-on" },
  { key: "fall-blowout", href: "/sprinkler-blowout", kind: "blowout" },
  { key: "repair", href: "/sprinkler-repair" },
]

/** The first sentence of what a visit includes, up to its colon when it lists parts: "Complete system activation and check." */
export function firstLine(included?: string): string {
  const first = includedList(included)[0] ?? ""
  const colon = first.indexOf(": ")
  return first ? `${colon < 0 ? first : first.slice(0, colon)}.` : ""
}

/** Inside the service's own dates; a service open all year is offered from the month before the window Settings holds for its kind to the month it closes; a service with no season is always on offer. */
function inSeason(entry: ServiceEntry, kind: "turn-on" | "blowout" | undefined, today: string, timing: SeasonTiming = DEFAULT_TIMING): boolean {
  if (!kind) return true
  if (entry.bookableFrom || entry.bookableTo) return inBookableWindow(entry, today)
  const month = (md: string) => Number(md.slice(0, 2))
  const { opens, closes } = timing.windows[kind]
  const before = month(opens) === 1 ? 12 : month(opens) - 1
  const span = (month(closes) - before + 12) % 12
  return (month(today.slice(5)) - before + 12) % 12 <= span
}

const year = (today: string) => Number(today.slice(0, 4))

/** A live pass for this season or a later one, from the jobs or the pass Home was given. */
export function holdsPass(jobs: readonly PortalJobType[], today: string, pass?: HomeOffersInput["pass"]): boolean {
  if (pass && (pass.status === "active" || pass.status === "pending") && pass.season >= year(today)) return true
  return jobs.some((j) => j.kind === "pass" && !j.canceled && (j.season ?? 0) >= year(today))
}

const canceledPassThisSeason = (jobs: readonly PortalJobType[], today: string) => jobs.some((j) => j.kind === "pass" && j.canceled && (j.season ?? 0) >= year(today))

const doneThisYear = (jobs: readonly PortalJobType[], kind: string, today: string) =>
  jobs.some((j) => j.visits.some((v) => v.kind === kind && v.status === "completed" && (v.completedOn ?? "").slice(0, 4) === today.slice(0, 4)))

export function homeOffers({ today, timing, catalogue, jobs, pass }: HomeOffersInput): HomeOffers {
  const upcoming = portalTimeline({ card: null, properties: [] }, jobs, today, timing).upcoming.length > 0
  if (upcoming) return { offers: [], sellPass: false }
  const holds = holdsPass(jobs, today, pass)
  const offers: HomeOffer[] = []
  for (const o of OFFERED) {
    const entry = catalogue.find((e) => e.key === o.key)
    if (!entry || entry.online !== "bookable") continue
    if (o.kind && (holds || doneThisYear(jobs, o.kind, today))) continue
    if (!inSeason(entry, o.kind, today, timing)) continue
    offers.push({ key: o.key, name: entry.name, line: firstLine(entry.included), price: priceRule(entry), href: o.href, icon: iconFor(entry.key) })
  }
  return { offers: offers.slice(0, MAX_OFFERS), sellPass: !holds && !canceledPassThisSeason(jobs, today) }
}

/**
 * What the Season Pass sell card knows about this customer: the zone count of their yard, when the account holds exactly one property and its zones (two yards have two prices, so
 * neither is "your yard" and the card gives the smallest yard's price), their first name and the season a pass bought today is for (`passSeasonOn`), for the picture of the pass.
 */
export function passOfferFacts(customer: Pick<PortalCustomerType, "firstName" | "properties">, today: string, timing?: SeasonTiming): { zones: number | null; firstName: string; season: number } {
  const only = customer.properties.length === 1 ? customer.properties[0]! : null
  return { zones: only?.zones && only.zones > 0 ? only.zones : null, firstName: customer.firstName, season: passSeasonOn(today, timing) }
}
