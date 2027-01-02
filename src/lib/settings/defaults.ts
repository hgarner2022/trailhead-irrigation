import type { AreaGroup, BillingSettings, BookingLimitsSettings, CompanySettings, JevSettings, ServiceAreaSettings, SeasonPassSettings, CapacityKind, OrganizationSettings, Town } from "@/lib/admin/types"

/**
 * What the scheduler runs on until Ryan saves Settings once. Every value here comes from the wiring plan's Answers and
 * the scheduling flow, not from Ryan, so `settings.get` reports `confirmed: false` until a change is logged.
 */
export const DEFAULTS_CONFIRMED = false

/** Visits of each kind that fit one truck-day (Answers 2). */
export const DEFAULT_CAPACITY: Record<CapacityKind, number> = { "turn-on": 8, inspection: 6, blowout: 14, repair: 4, other: 2 }

/** Weeks ahead each window is committed: spring 4, July 4, fall 2 (the fall forecast only sees a fortnight). */
export const DEFAULT_LEAD_WEEKS = { "turn-on": 4, inspection: 4, blowout: 2 } as const

export const DEFAULT_FALL_TOWN_ORDER: Town[] = ["Firestone", "Erie", "Longmont", "Broomfield", "Louisville", "Lafayette"]
export const DEFAULT_SPRING_TOWN_ORDER: Town[] = [...DEFAULT_FALL_TOWN_ORDER].reverse()

/**
 * SEED DATA ONLY (Dec 1 2026, Hannah: season dates are backend data, never hard-coded). This populates an empty database and the Storybook fixtures; the Season Pass, the booking form and the
 * scheduler read the dates through `seasonTiming` (src/lib/settings/season-windows.ts), from each service's bookable dates and the saved settings, and fall back to these only when neither has them.
 * A test (season-literals.test.ts) fails when a season date is written anywhere else in src.
 * The windows for one season: turn-on April 15 to May 31 (Hannah, Nov 23 2026, confirmed twice), inspection July 1 to 31, blowout October 1 to November 15.
 * This is the one place the turn-on's dates are written in code: the booking form, the Season Pass price rules and the seed read it, and a test holds the admin
 * snapshot to it. The blowout's last day (Oct 31 in the snapshot, Nov 15 here) is an open question for Hannah and is left as it was.
 */
export const defaultWindows = (season: number): OrganizationSettings["windows"] => [
  { kind: "turn-on", opensOn: `${season}-04-15`, closesOn: `${season}-05-31`, leadWeeks: DEFAULT_LEAD_WEEKS["turn-on"] },
  { kind: "inspection", opensOn: `${season}-07-01`, closesOn: `${season}-07-31`, leadWeeks: DEFAULT_LEAD_WEEKS.inspection },
  { kind: "blowout", opensOn: `${season}-10-01`, closesOn: `${season}-11-15`, leadWeeks: DEFAULT_LEAD_WEEKS.blowout },
]

/**
 * SEED DEFAULTS for Settings › Services › Season Pass timing, used when the saved settings have none: the turn-on's "Our recommended" is May 1 to May 15 (Hannah, Nov 23 2026), so the days before
 * it are "Early season" and the days after it "Late season" (the month words beside them, Late April, Early May, Late May, are read from these dates by `preferenceWords`, Dec 16 2026); a visit whose window opens within 14 days is booked as an exact day (Dec 1 2026). Read through `seasonTiming`, never directly.
 */
export const DEFAULT_SEASON_PASS: SeasonPassSettings = { exactWithinDays: 14, recommendedFrom: "05-01", recommendedTo: "05-15" }

/**
 * SEED: the fall blowout's "Our recommended" is October 8 to October 20 (Hannah, Dec 16 2026: mid October, so the recommended days end before the usual first hard freeze, which the
 * first-freeze page puts at about October 19 to 28). The days before it are "Early season" (Early October) and the days after it to the window's close "Late season". Saved as
 * `settings.seasonPass.blowoutRecommendedFrom` and `To` (on no screen yet); read through `seasonTiming`, never directly. A blowout window that does not hold these days on both sides is split in thirds instead.
 */
export const DEFAULT_BLOWOUT_RECOMMENDED = { from: "10-08", to: "10-20" } as const

/** SEED: from November 1 a Season Pass is sold for next season (wiring plan, decision 15). Saved as `settings.seasonPass.nextSeasonFrom` (on no screen yet); read through `seasonTiming`, never directly. */
export const DEFAULT_NEXT_SEASON_FROM = "11-01"

/** Erie anchors a day and the second town rotates (Answers 1). */
export const DEFAULT_AREAS: Pick<AreaGroup, "name" | "towns">[] = [
  { name: "Erie and Firestone", towns: ["Erie", "Firestone"] },
  { name: "Longmont", towns: ["Longmont"] },
  { name: "Louisville and Lafayette", towns: ["Louisville", "Lafayette"] },
  { name: "Broomfield", towns: ["Broomfield"] },
]

/** Invoices due in two weeks and no sales tax, until the office saves Settings › Billing (Ryan has not yet said whether he collects Colorado sales tax). */
export const DEFAULT_BILLING: BillingSettings = { dueDays: 14, collectsSalesTax: false, salesTaxPercent: 0 }

/** SEED: how many bookings and requests the website takes, how long a tapped time is held and how fast a caller may ask, until the saved settings say otherwise (`settings.bookingLimits`). Read through `loadBookingLimits`, never directly. */
export const DEFAULT_BOOKING_LIMITS: BookingLimitsSettings = {
  siteBookingsPerHour: 10, siteBookingsPerDay: 40, bookingsPerEmailPerHour: 3, bookingsPerAddressPerHour: 3,
  siteRequestsPerHour: 20, siteRequestsPerDay: 100, requestsPerEmailPerHour: 3, requestsPerAddressPerHour: 3,
  holdMinutes: 10, holdLifetimeMinutes: 30, heldTimesPerCaller: 4, heldTimesSite: 30,
  callsPerCallerPerMinute: 20, callsPerEmailPerMinute: 10, addressLookupsPerCallerPerHour: 10, emailChecksPerCallerPerHour: 10, emailChecksPerAddressPerHour: 5, publicRequestsPerCallerPerMinute: 60,
}

/**
 * SEED: the business's own details (Settings, Company settings) until the office saves them: the name the messages carry, the phone, the email and the address, and the first name in "Text Ryan".
 * This is the ONE place they are typed in code; everything else reads them through `companyOf` (src/lib/settings/company.ts) or `loadCompany`, and company-literals.test.ts fails when the phone,
 * the email or the street is typed anywhere else in src.
 */
export const DEFAULT_COMPANY: CompanySettings = {
  name: "Trailhead Lawn & Irrigation",
  phone: "+19706927270",
  email: "ryan@trailheadirrigation.com",
  street: "137 Morgan Circle North",
  city: "Erie",
  state: "CO",
  zip: "80516",
  contactName: "Ryan",
  website: "https://www.trailheadirrigation.com",
}

/**
 * SEED: the service area (Settings, Service area) until the office saves it: the USPS ZIP codes of the six towns, each with its town (a county address with an Erie mailing address carries
 * the Erie ZIP). The ONE place they are typed in code; everything else reads them through `serviceAreaOf` (src/lib/settings/service-area.ts) or `loadServiceArea`, and
 * service-area-literals.test.ts fails when the list is typed anywhere else in src.
 */
export const DEFAULT_SERVICE_AREA: ServiceAreaSettings = {
  zips: {
    "80516": "Erie",
    "80501": "Longmont",
    "80503": "Longmont",
    "80504": "Longmont",
    "80027": "Louisville",
    "80026": "Lafayette",
    "80520": "Firestone",
    "80020": "Broomfield",
    "80021": "Broomfield",
    "80023": "Broomfield",
  },
}

/** SEED: the Google review count the review schema states (`aggregateRating.reviewCount`) until the office saves one; re-verify it against the Google Business Profile when it changes. */
export const DEFAULT_REVIEW_COUNT = 39

/** SEED: what Jev may spend in a month until the office saves another (read through `jevSettingsOf`). */
export const DEFAULT_JEV: JevSettings = { monthlyUsd: 5 }

/** The settings an organization starts with for `season`. People and areas are rows, so they are not here. */
export const defaultSettings = (season: number): Omit<OrganizationSettings, "people" | "areas"> => ({
  windows: defaultWindows(season),
  bufferPercentEarly: 25,
  bufferPercentLate: 15,
  fallTownOrder: DEFAULT_FALL_TOWN_ORDER,
  springTownOrder: DEFAULT_SPRING_TOWN_ORDER,
  messages: [],
  billing: DEFAULT_BILLING,
  seasonPass: DEFAULT_SEASON_PASS,
})

/** The text-reminder hour in Mountain time (Answers); the day-before text goes out in the daily run, which sets the real hour. */
export const DEFAULT_REMINDER_HOUR = 17

export const DEFAULT_SETTINGS = defaultSettings(2027)

/** The days the whole company is closed (`settings.closedDates`): none until someone saves one. */
export const DEFAULT_CLOSED_DATES = { dates: [] as string[], yearly: [] as string[] }
/** Minutes between the offered start times of a kind of visit (`settings.startEvery`); a kind not named is every 30. A blowout is 30 minutes, so half-hour starts left an hour between two of them. */
export const DEFAULT_START_EVERY = { blowout: 15 } as const
/** How many days ahead a customer's first day is (`settings.bookingNotice`): 1, tomorrow, as it was before the setting. */
export const DEFAULT_BOOKING_NOTICE = { days: 1 }
/** How old a person's Jobber calendar may be before an offer reads it again, and how long it may fail before Home says so (`settings.jobberCalendar`). */
export const DEFAULT_JOBBER_CALENDAR = { refreshMinutes: 30, alertHours: 24 }
