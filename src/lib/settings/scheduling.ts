import type { OrganizationSettings, VisitKind } from "@/lib/admin/types"
import { addDays } from "@/lib/admin/calendar"
import { DEFAULT_BOOKING_NOTICE, DEFAULT_CLOSED_DATES, DEFAULT_JOBBER_CALENDAR, DEFAULT_START_EVERY } from "./defaults"

// What the offer rule reads from Settings besides people and services (Dec 23 2026; the owner: anything that can change is backend data): the days the whole company is closed,
// how much notice a customer's booking needs, how often each person's Jobber calendar is read again, and how far apart a kind's offered start times are. Each is a key in the organization's settings JSON (no migration); a row that
// never saved it, or a value that breaks its rule, reads the seed in `defaults.ts`, which is how the app behaved before the key existed. Pure, no I/O: the server loader is
// `loadSchedulingRules` (src/lib/settings/server/scheduling.ts). On no Settings screen yet.

export interface ClosedDates {
  /** whole days, "YYYY-MM-DD" */
  dates: string[]
  /** the same day every year, "MM-DD" */
  yearly: string[]
}

export interface BookingNotice {
  /** days between today and the first day a customer may book: 1 is tomorrow */
  days: number
}

export interface JobberCalendar {
  /** an offer reads a person's Jobber calendar again when the last good read is older than this */
  refreshMinutes: number
  /** Home hears about a calendar that cannot be read once its last good read is older than this */
  alertHours: number
}

type Saved = Pick<OrganizationSettings, "closedDates" | "bookingNotice" | "jobberCalendar" | "startEvery"> | null | undefined

const whole = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max
const realDate = (day: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T12:00:00Z`)) && new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) === day

export const MAX_NOTICE_DAYS = 60
export const NOTICE_LIMITS = { min: 1, max: MAX_NOTICE_DAYS } as const
export const REFRESH_LIMITS = { min: 5, max: 1440 } as const
export const ALERT_LIMITS = { min: 1, max: 168 } as const
/** The steps a kind's start times may be offered on, in minutes. */
export const START_STEPS = [10, 15, 20, 30, 60] as const
export type StartStep = (typeof START_STEPS)[number]
export type StartEvery = Partial<Record<VisitKind, StartStep>>

const isStartStep = (v: unknown): v is StartStep => (START_STEPS as readonly unknown[]).includes(v)

/** Minutes between offered starts by visit kind: the saved ones over the seed; a value that is not one of `START_STEPS` is ignored. A kind not named is every 30. */
export function startEveryOf(settings: Saved): StartEvery {
  const saved = Object.entries(settings?.startEvery ?? {}).filter(([, v]) => isStartStep(v))
  return { ...DEFAULT_START_EVERY, ...Object.fromEntries(saved) }
}

export const isClosedDate = (v: unknown): v is string => typeof v === "string" && realDate(v)
/** 2028 is a leap year, so February 29 is a day a year may have. */
export const isYearlyDay = (v: unknown): v is string => typeof v === "string" && /^\d{2}-\d{2}$/.test(v) && realDate(`2028-${v}`)

export function closedDatesOf(settings: Saved): ClosedDates {
  const saved = settings?.closedDates
  return saved && Array.isArray(saved.dates) && Array.isArray(saved.yearly) ? { dates: saved.dates.filter(isClosedDate), yearly: saved.yearly.filter(isYearlyDay) } : DEFAULT_CLOSED_DATES
}

export function bookingNoticeOf(settings: Saved): BookingNotice {
  const days = settings?.bookingNotice?.days
  return whole(days, NOTICE_LIMITS.min, NOTICE_LIMITS.max) ? { days } : DEFAULT_BOOKING_NOTICE
}

export function jobberCalendarOf(settings: Saved): JobberCalendar {
  const saved = settings?.jobberCalendar
  return {
    refreshMinutes: whole(saved?.refreshMinutes, REFRESH_LIMITS.min, REFRESH_LIMITS.max) ? saved!.refreshMinutes : DEFAULT_JOBBER_CALENDAR.refreshMinutes,
    alertHours: whole(saved?.alertHours, ALERT_LIMITS.min, ALERT_LIMITS.max) ? saved!.alertHours : DEFAULT_JOBBER_CALENDAR.alertHours,
  }
}

/** The closed days from `from` to `to`, both inclusive, in order. */
export function closedDaysBetween(closed: ClosedDates, from: string, to: string): string[] {
  if (closed.dates.length === 0 && closed.yearly.length === 0) return []
  const dates = new Set(closed.dates)
  const yearly = new Set(closed.yearly)
  const out: string[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) if (dates.has(day) || yearly.has(day.slice(5))) out.push(day)
  return out
}

/** The first day a customer may be offered, counted from `today`; the office is never held to it. */
export const firstBookableDay = (notice: BookingNotice, today: string): string => addDays(today, notice.days)
