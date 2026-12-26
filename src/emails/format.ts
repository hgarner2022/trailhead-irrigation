// Pure wording helpers shared by the email and text templates. Only pure imports (the company's seed and reader), so a template stays a pure function.
import { DEFAULT_COMPANY_DETAILS, textLine, type Company } from "@/lib/settings/company"

export type { Company }

/** What every message calls the customer's page: the one name in every link, button and sentence (`your ${ACCOUNT_NAME}`). The portal design (docs/plans/2026-11-18-customer-portal-design.md) set it. */
export const ACCOUNT_NAME = "Trailhead account"

/** The change line of the day-before text and email: that day the online cut-off has passed, so the customer is sent to Ryan, never to "pick another day". At the seed's company; a message reads `textLine(company)`. */
export const TEXT_RYAN_LINE = textLine()

/** The receipt's own number, the payment id's short form: "R-1A2B3C4D". The receipt email and the receipt page in the account both carry it. */
export const receiptNumber = (paymentId: string) => `R-${paymentId.replace(/-/g, "").slice(0, 8).toUpperCase()}`

/** The one link every money email carries to the customer's page. Hannah, Nov 18 2026: short enough for one line on a phone. */
export const SEE_JOB = "See it in your account"

/** The line above the footer of every customer email. */
export const SIGN_OFF = "The Trailhead crew"

/** The business as a message prints it, from the company's details (Settings, Company settings); `BUSINESS` is the seed's, `businessOf(d.company)` what a message renders with. */
export const businessOf = (c: Company = DEFAULT_COMPANY_DETAILS) => ({ name: c.name, address: c.addressLine, phone: c.phoneDisplay, phoneTel: c.phoneTel, company: c })
export const BUSINESS = businessOf()

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

const parts = (day: string) => {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number) as [number, number, number]
  return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay() }
}

/** "Tuesday, May 5" from an ISO day. */
export function longDay(day: string): string {
  const { m, d, weekday } = parts(day)
  return `${WEEKDAYS[weekday]}, ${MONTHS[m - 1]} ${d}`
}

/** "Friday, November 20, with Ryan"; just the day when no one has the visit. */
export const whoWithDay = (day: string, who: string | null | undefined) => `${longDay(day)}${who ? `, with ${who}` : ""}`

/** "Tue, May 5" for a text. */
export function shortDay(day: string): string {
  const { m, d, weekday } = parts(day)
  return `${WEEKDAYS[weekday]!.slice(0, 3)}, ${MONTHS[m - 1]!.slice(0, 3)} ${d}`
}

/** "Dec 1" for a text or a line that names a due day. */
export function monthDay(day: string): string {
  const { m, d } = parts(day)
  return `${MONTHS[m - 1]!.slice(0, 3)} ${d}`
}

/** "8:00 am": the exact start of a visit, never a window or a span. */
export function timeText(startTime: string): string {
  const hour = Number(startTime.slice(0, 2))
  const minute = startTime.slice(3, 5)
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minute} ${hour >= 12 ? "pm" : "am"}`
}

/** "$1,234"; a credit reads "-$45", never "$-45". */
export const dollars = (n: number) => (n < 0 ? `-$${(-n).toLocaleString("en-US")}` : `$${n.toLocaleString("en-US")}`)

/** "Tuesday, May 5 at 8:00 am" or just the day when no time is set. */
export function whenText(day: string, startTime: string | null): string {
  return startTime ? `${longDay(day)} at ${timeText(startTime)}` : longDay(day)
}

/** The visit as the messages know it. `name` reads in a sentence ("spring turn-on"). */
export interface VisitFacts {
  id: string
  name: string
  /** ISO day */
  day: string
  /** "08:00", or null while only the day is known */
  startTime: string | null
  /** how long the visit runs, in minutes: its own, else the service's catalogue minutes; only the calendar entry reads it (never said to a customer as a range) */
  minutes?: number
  /** the first name of the person on the visit ("Ryan"); null while the visit has no one, and then the messages say nothing about who */
  who: string | null
  /** the first name of the person who has the visit now, whether or not `who` may be said yet (the day-before message): a text about this visit opens with it ("Hey, this is Ryan with ...") and the emails say who is coming from it (`whoIsComing`); absent when no one has the visit and in older rows, which read `who` */
  person?: string | null
  /** the property's gate code and on-site contact, when it has them; no template says them yet (step 3 writes them into the facts only) */
  gateCode?: string
  contactName?: string
  /** the street address alone ("412 Ash St"), for a sentence that says where */
  address: string
  /** street address and town, for the calendar's location */
  location: string
  /** the app's signed link to the .ics file */
  icsUrl: string
  /** the signed link to this visit's page, which opens already signed in as the customer (`visitLinkUrl`); texts carry it, absent in older rows */
  visitUrl?: string
  /** a one-line note Ryan added when he moved the visit (`visits.move` `note`); only the date-moved messages say it */
  note?: string
  /** the visit is at a property that must be home: the date-moved text asks "Reply YES or pick another day" and the visit reads Waiting on customer until they answer */
  asked?: boolean
  /** a move that kept the day and gave or changed the time: the date-moved messages say "still {day}, now at {time}" */
  sameDay?: boolean
  /** the saved closed days before a visit (Settings › Services, "Changes online"), for "Last day to change online"; absent (an older row, or the default of 1) reads the default */
  cutoffDays?: number
}

/** Ryan's note as a text carries it: plain ASCII (smart quotes and dashes made plain), one line, ending in a full stop. "" when there is none. */
export function noteLine(note: string | undefined): string {
  const plain = (note ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim()
  return plain ? (/[.!?]$/.test(plain) ? plain : `${plain}.`) : ""
}

/** "the Trailhead crew": who is coming when no one has the visit, in the words of the sign-off every customer email carries (never a second literal). */
export const THE_CREW = `${SIGN_OFF.charAt(0).toLowerCase()}${SIGN_OFF.slice(1)}`

/**
 * Who is coming, for EVERY customer email (the owner, Dec 26 2026: "It should default to whoever on the schedule is in there, and if it's unassigned, then it should say the Trailhead crew.
 * It may be Ryan, it may not be."): the first name of the person on the visit when someone has it, else "the Trailhead crew". Never a typed name. `person` is who has the visit now;
 * a row queued before it was carried has only `who` (the name once the day-before message existed). Texts do not read this: they keep `who` and their own rule.
 */
export const whoIsComing = (v: Partial<Pick<VisitFacts, "who" | "person">>) => v.person ?? v.who ?? THE_CREW

/** The same at the start of a sentence: "Ryan", "The Trailhead crew". */
export const whoIsComingFirst = (v: Partial<Pick<VisitFacts, "who" | "person">>) => {
  const who = whoIsComing(v)
  return `${who.charAt(0).toUpperCase()}${who.slice(1)}`
}


/**
 * What happens at each visit, one plain line, said of whoever is coming (`whoIsComingFirst`: the person on the visit, else "The Trailhead crew"; the owner, Dec 26 2026: never a
 * typed "Ryan"). The crew is the default for a caller that holds no visit.
 */
export const visitDoes = (kind: "turn-on" | "inspection" | "blowout", who: string = whoIsComingFirst({})) =>
  kind === "turn-on"
    ? `${who} turns the water on, runs every zone and checks the heads.`
    : kind === "inspection"
      ? `${who} runs every zone and looks for coverage gaps, clogged nozzles and zones that run long, then adjusts what they find.`
      : `${who} blows the water out of every line before the first hard freeze.`

const andList = (items: string[]) => (items.length <= 2 ? items.join(" and ") : `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`)

/** "You pay $0 today. We charge $145 after the spring turn-on and $95 after the fall blowout to the card ending 4242." */
export function moneyLine(visits: { name: string; amount: number }[], cardLast4: string | null | undefined): string {
  return `You pay $0 today. We charge ${andList(visits.map((v) => `${dollars(v.amount)} after the ${v.name}`))}${cardLast4 ? ` to the card ending ${cardLast4}` : ""}.`
}

/** The money line of a pass sold by the office with no card and no link to add one: "You pay $145 after the spring turn-on and $95 after the fall blowout, by check, Venmo or cash at the visit." */
export function atVisitMoneyLine(visits: { name: string; amount: number }[]): string {
  return `You pay ${andList(visits.map((v) => `${dollars(v.amount)} after the ${v.name}`))}, by check, Venmo or cash at the visit.`
}

/** The line under the money line when the card is still to be added: the office sold the pass and emailed the link. */
export const ADD_CARD_LINE = `Add your card from the link below and we charge it after each visit. The link is good for 24 hours; your ${ACCOUNT_NAME} can make a new one any time.`

/** The line for a visit whose chosen day filled up before the card was saved. */
export const filledLine = (from: string, to: string) => `Your first choice, ${longDay(from)}, filled up, so we put it on ${longDay(to)}.`
