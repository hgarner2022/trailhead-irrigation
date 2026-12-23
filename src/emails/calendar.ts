// Add-to-calendar, pure: Google's render link and the body of an .ics file. The app serves the .ics at
// /api/visits/[id]/calendar.ics?token=, so Apple and Outlook calendars take it.
import { businessOf, type Company, type VisitFacts } from "./format"

const TZ = "America/Denver"

const compact = (day: string) => day.slice(0, 10).replaceAll("-", "")
const addOneDay = (day: string) => {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}
/** The length of a calendar entry when the visit's own minutes are not known: the office's default visit length (`windowLabel`, `DEFAULT_WINDOW_MINUTES`). */
export const DEFAULT_VISIT_MINUTES = 120

/** `minutes` after `time` on `day`, as a wall-clock stamp ("20270505T100000"); an end past midnight rolls to the next day. */
const wall = (day: string, time: string, plusMinutes = 0) => {
  const total = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + plusMinutes
  const d = total >= 24 * 60 ? addOneDay(day) : day
  const m = total % (24 * 60)
  return `${compact(d)}T${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`
}

/** What a calendar entry needs of a visit: the screens that only know the pass build this much. */
export type CalendarVisit = Pick<VisitFacts, "id" | "name" | "day" | "startTime" | "location" | "icsUrl" | "minutes">

const title = (v: CalendarVisit) => `Trailhead: your ${v.name}`
/** The entry's note, with the company's name and phone (Settings, Company settings; the seed's when none is given). */
const details = (v: CalendarVisit, company?: Company) => `${businessOf(company).name} is coming for your ${v.name}. Questions: ${businessOf(company).phone}.`

/** The calendar.google.com render link. A visit with a time runs its own length (`minutes`, the service's catalogue minutes) from that start in Mountain time; one without is an all-day event. */
export function googleCalendarUrl(v: CalendarVisit, company?: Company): string {
  const dates = v.startTime ? `${wall(v.day, v.startTime)}/${wall(v.day, v.startTime, v.minutes ?? DEFAULT_VISIT_MINUTES)}` : `${compact(v.day)}/${compact(addOneDay(v.day))}`
  const q = new URLSearchParams({ action: "TEMPLATE", text: title(v), dates, details: details(v, company), location: v.location })
  if (v.startTime) q.set("ctz", TZ)
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}

/** The two "Add to calendar" links of a visit read by `loadVisitFacts`, one rule for every screen: an exact time once it was chosen or told, the whole day until then. The .ics route reads the same facts. */
export const calendarLinks = (v: CalendarVisit, company?: Company) => ({ googleHref: googleCalendarUrl(v, company), icsHref: v.icsUrl })

const escapeIcs = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n")

/** The UTC instant of a Mountain wall-clock time, so the file needs no VTIMEZONE block. */
function mountainToUtc(day: string, time: string, plusMinutes = 0): string {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number) as [number, number, number]
  const total = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + plusMinutes
  const hour = Math.floor(total / 60)
  const minute = total % 60
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
  for (const offset of [6, 7]) {
    const t = new Date(Date.UTC(y, m - 1, d, hour + offset, minute))
    const got = Object.fromEntries(fmt.formatToParts(t).map((p) => [p.type, Number(p.value)]))
    if (got.hour === hour % 24 && got.minute === minute && got.day === new Date(Date.UTC(y, m - 1, d, hour)).getUTCDate()) return t.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z")
  }
  return `${compact(day)}T${String(hour).padStart(2, "0")}${String(minute).padStart(2, "0")}00Z`
}

export function icsFile(v: CalendarVisit, stamp: Date, url: string, company?: Company): string {
  const when = v.startTime
    ? [`DTSTART:${mountainToUtc(v.day, v.startTime)}`, `DTEND:${mountainToUtc(v.day, v.startTime, v.minutes ?? DEFAULT_VISIT_MINUTES)}`]
    : [`DTSTART;VALUE=DATE:${compact(v.day)}`, `DTEND;VALUE=DATE:${compact(addOneDay(v.day))}`]
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Trailhead Lawn & Irrigation//Visits//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:visit-${v.id}@trailheadirrigation.com`, `DTSTAMP:${stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z")}`, ...when,
    `SUMMARY:${escapeIcs(title(v))}`, `LOCATION:${escapeIcs(v.location)}`, `DESCRIPTION:${escapeIcs(details(v, company))}`, `URL:${url}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n") + "\r\n"
}
