import { callLine } from "@/lib/settings/company"
import { CITY_DATA } from "@/lib/city-data"

// One source of truth for site navigation. The header renders it as
// dropdowns, the footer renders every link flat, and both stay in sync.
//
// Why the footer matters: the header's dropdown panels are hidden until
// opened, so the footer is where every service and city link is guaranteed
// to be plain, visible HTML for crawlers. Never remove links from the
// footer to "clean it up".

export type NavLink = {
  label: string
  href: string
}

/**
 * Services, one plain list in the order of the year. Every entry is a
 * service a customer can book, and every entry links to that service's own
 * page. Nothing else goes in this list. Lawn Aeration and Christmas Lights were taken out on Dec 15 2026 (Hannah): their pages
 * stay up at /aeration and /christmas-lights, but the header, the footer and the seasonal chip no longer link to them.
 */
export const SERVICES: NavLink[] = [
  { label: "Spring: Turn On and Tune Up", href: "/spring-turn-on" },
  { label: "Summer: Inspection and Tune Up", href: "/sprinkler-tune-up" },
  { label: "Sprinkler Repair", href: "/sprinkler-repair" },
  { label: "Fall: Blowout and Winterization", href: "/sprinkler-blowout" },
  { label: "New System Installation", href: "/sprinkler-installation" },
  { label: "Smart Controllers", href: "/smart-controllers" },
  { label: "Water Efficiency and Drip", href: "/water-efficiency" },
]

/**
 * Things that are not services: reference pages and the bundle. They are
 * not in the Services dropdown. Water Rebates is linked from the footer and
 * from the smart-controller and water-efficiency pages; the Season Pass is
 * sold from /pricing and the homepage.
 */
export const RESOURCE_LINKS: NavLink[] = [
  { label: "Water Rebates", href: "/water-rebates" },
  { label: "Season Pass", href: "/season-pass" },
  { label: "First Freeze Dates", href: "/first-freeze-dates" },
]

export const CITY_LINKS: NavLink[] = CITY_DATA.map((city) => ({
  label: `${city.name}, CO`,
  href: `/services/${city.slug}`,
}))

/** Top-level links that are plain pages (no dropdown). */
export const PRIMARY_LINKS: NavLink[] = [
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "/about" },
  { label: "Blog", href: "/blog" },
]

// The marketing site's phone is the company's (Settings, Company settings), read by the pages through `loadSiteFacts` (src/lib/site/facts.ts); nothing here types it.
/** The one line that sends a customer to Ryan by phone, used wherever a customer is told to call or text (`callLine(company)` where the saved company is in hand). */
export const CALL_LINE = callLine()

/**
 * The one rotating "seasonal" promo. Shown as a small chip in the hero and
 * at the top of the mobile menu, not in the header bar. The spring chip books a turn-on: its link is `turnOnHref`, which the
 * page hands in from `bookLink(links, "spring-turn-on")` (src/lib/booking-links.ts); the Jobber page when none is given.
 */
export function getSeasonalPromo(date: Date, turnOnHref: string = JOBBER_BOOK_PATH, blowoutClosed = false): NavLink {
  const m = date.getMonth() // 0 = January
  if (m === 10) return { label: blowoutClosed ? NOT_BOOKING_BLOWOUTS : "Still time for your blowout. Book this week.", href: "/sprinkler-blowout" }
  if (m === 11 || m <= 2) return { label: "Book your Season Pass now", href: "/season-pass" }
  if (m <= 4) return { label: "Now booking: spring turn-ons", href: turnOnHref }
  if (m <= 7) return { label: "Now scheduling: new installs", href: "/sprinkler-installation" }
  return { label: blowoutClosed ? NOT_BOOKING_BLOWOUTS : "Now booking: fall blowouts", href: "/sprinkler-blowout" }
}

/** What stands where a blowout booking button was while Settings has the blowout not bookable online (`blowoutClosed`, src/lib/booking-links.ts), with the Season Pass button under it. */
export const NOT_BOOKING_BLOWOUTS = "We're not booking blowouts right now."
/** The Season Pass button's words. */
export const GET_SEASON_PASS = "Get a Season Pass"

/** The Jobber booking page (the embed): where every Book Online button goes while APP_BOOKING_LINKS is off. The one place the website writes it. */
export const JOBBER_BOOK_PATH = "/book"

/**
 * The app's own booking form (served only while APP_BOOKING_FORM=on). A marketing page never links here itself: every Book Online button goes
 * through `bookLink` (src/lib/booking-links.ts), which uses `bookHref` only while APP_BOOKING_LINKS is on.
 */
export const BOOKING_PATH = "/booking"
/** The booking form's entry keys (`CATALOGUE` in src/lib/booking/services.ts; a test holds the two lists together). Kept here so nav.ts pulls no catalogue code into the header. */
export const BOOKING_KEYS = ["season-pass", "spring-turn-on", "fall-blowout", "inspection", "repair", "rachio-install", "water-efficiency", "install", "big-repair", "lights", "aeration"] as const
export type BookingKey = (typeof BOOKING_KEYS)[number]
/** Old names a page may still use for an entry: the blowout page's "winterization". */
const BOOKING_ALIASES: Record<string, BookingKey> = { winterization: "fall-blowout", blowout: "fall-blowout", "turn-on": "spring-turn-on" }

/**
 * The booking form opened on one service: `/booking?service=fall-blowout`, with `&zones=8` when a zone count is known. An unknown key opens the
 * form's list. Pure; read only by `bookLink`.
 */
export function bookHref(key: string, zones?: number): string {
  const service = (BOOKING_KEYS as readonly string[]).includes(key) ? key : BOOKING_ALIASES[key]
  if (!service) return BOOKING_PATH
  const params = new URLSearchParams({ service })
  if (zones !== undefined && Number.isInteger(zones) && zones > 0) params.set("zones", String(zones))
  return `${BOOKING_PATH}?${params}`
}
