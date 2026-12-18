import { DEFAULT_COMPANY_DETAILS, callLine } from "@/lib/settings/company"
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

/**
 * The marketing site's phone, from the company's seed (`DEFAULT_COMPANY`, src/lib/settings/defaults.ts): the marketing pages are static and import no server code, so they read the seed
 * and not what Settings, Company settings saved (the account, checkout, booking, texts and emails read the saved values through `loadCompany`).
 */
export const PHONE_DISPLAY = DEFAULT_COMPANY_DETAILS.phoneDisplay
export const PHONE_TEL = DEFAULT_COMPANY_DETAILS.phoneTel
/** The one line that sends a customer to Ryan by phone, used wherever a customer is told to call or text (`callLine(company)` where the saved company is in hand). */
export const CALL_LINE = callLine()

/**
 * The one rotating "seasonal" promo. Shown as a small chip in the hero and
 * at the top of the mobile menu, not in the header bar.
 */
export function getSeasonalPromo(date: Date): NavLink {
  const m = date.getMonth() // 0 = January
  if (m === 10) return { label: "Still time for your blowout. Book this week.", href: "/sprinkler-blowout" }
  if (m === 11 || m <= 2) return { label: "Book your Season Pass now", href: "/season-pass" }
  if (m <= 4) return { label: "Now booking: spring turn-ons", href: "/book" }
  if (m <= 7) return { label: "Now scheduling: new installs", href: "/sprinkler-installation" }
  return { label: "Now booking: fall blowouts", href: "/sprinkler-blowout" }
}

/**
 * Where the app booking form will live, once it replaces the Jobber iframe on /book. Nothing links here yet: `bookHref` is ready for the
 * service pages to adopt when the route exists, and every live Book Online button still goes to /book.
 */
export const BOOKING_PATH = "/booking"
/** The booking form's entry keys (`CATALOGUE` in src/lib/booking/services.ts; a test holds the two lists together). Kept here so nav.ts pulls no catalogue code into the header. */
export const BOOKING_KEYS = ["season-pass", "spring-turn-on", "fall-blowout", "inspection", "repair", "rachio-install", "water-efficiency", "install", "big-repair", "lights", "aeration"] as const
export type BookingKey = (typeof BOOKING_KEYS)[number]
/** Old names a page may still use for an entry: the blowout page's "winterization". */
const BOOKING_ALIASES: Record<string, BookingKey> = { winterization: "fall-blowout", blowout: "fall-blowout", "turn-on": "spring-turn-on" }

/**
 * The booking form opened on one service: `/booking?service=fall-blowout`, with `&zones=8` when a zone count is known. An unknown key opens the
 * form's list. Pure; not yet used by any live link (the route does not exist).
 */
export function bookHref(key: string, zones?: number): string {
  const service = (BOOKING_KEYS as readonly string[]).includes(key) ? key : BOOKING_ALIASES[key]
  if (!service) return BOOKING_PATH
  const params = new URLSearchParams({ service })
  if (zones !== undefined && Number.isInteger(zones) && zones > 0) params.set("zones", String(zones))
  return `${BOOKING_PATH}?${params}`
}
