import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { jobUrl } from "@/lib/admin/links"
import { visitActions } from "../visit-action-set"
import { jobActions } from "../job-action-set"
import { addTimeOff, removeTimeOff } from "../time-off-actions"
import { closeDay, moveDay, openDay, putBackDay } from "../day-actions"
import { ScheduleScreen, type ScheduleView } from "@/app/(admin)/admin/_screens/ScheduleScreen"
import { MONEY_OPTIONS, WORK_OPTIONS, filterFrom } from "@/app/(admin)/admin/_screens/visits-model"
import { getAdminData } from "@/lib/admin/data"
import { requireAdmin } from "@/lib/auth/guard"
import { jevAvailable } from "@/lib/jev/door"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"

const timeOffActions = { add: addTimeOff, remove: removeTimeOff }

export const metadata: Metadata = { title: "Schedule" }
/** `?week=` and `?day=` are typed by hand or by an old link; anything that is not a calendar day is ignored. */
const validDay = (value: string | undefined) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : undefined)
const VIEWS: readonly string[] = ["week", "day", "month", "list"]

// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

type SearchParams = Partial<Record<"view" | "week" | "day" | "visit" | "job" | "customer" | "forJob" | "money" | "work", string | string[] | undefined>>
/** A repeated parameter (`?visit=a&visit=b`) is its first value. */
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

// Week, Day, Month and List (the old Visits page): `?view=list` is the List, `?forJob=` keeps one job's visits there and `?money=` and `?work=` are its filters.
// A record in the address (`?visit=`, `?job=`, `?customer=`) opens in the panel over whichever view this is.
/** The Day view's menu, an admin's: Close this day, Open this day, Move this day's visits. */
const dayActions = { close: closeDay, open: openDay, move: moveDay, putBack: putBackDay }

export default async function SchedulePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const me = await requireAdmin()
  const raw = await searchParams
  const [view, week, day, visit, job, customer, forJob, money, work] = (["view", "week", "day", "visit", "job", "customer", "forJob", "money", "work"] as const).map((k) => one(raw[k]))
  // an old `?job=<id>` address is the job's own page now
  if (job) redirect(jobUrl(job))
  const data = await getAdminData("live")
  // a tech moves only their own visits: every other block is locked (the API refuses the rest in any case)
  const ownPersonId = me.role === "tech" ? (data.settings.people.find((p) => p.email?.toLowerCase() === me.email.toLowerCase())?.id ?? null) : undefined
  // A link to one visit opens on the week it is in.
  const visitStart = data.visits.find((v) => v.id === visit)?.startAt
  const visitDay = visitStart ? dayOf(visitStart, TIME_ZONE) : undefined
  const open = validDay(day) ?? validDay(week) ?? visitDay
  const tab: ScheduleView | undefined = view && VIEWS.includes(view) ? (view as ScheduleView) : validDay(day) ? "day" : validDay(week) || visitDay ? "week" : undefined
  const defaultFilters = [...filterFrom("money", money, MONEY_OPTIONS), ...filterFrom("work", work, WORK_OPTIONS)]
  return (
    <ScheduleScreen
      data={data}
      today={new Date().toISOString()}
      defaultTab={tab}
      defaultDay={open}
      defaultVisitId={visit}
      defaultJobId={job}
      defaultCustomerId={customer}
      forJob={forJob}
      defaultFilters={defaultFilters}
      ownPersonId={ownPersonId}
      visitActions={visitActions}
      jobActions={jobActions}
      timeOffActions={timeOffActions}
      {...(me.role === "tech" ? {} : { dayActions })}
      {...(jevAvailable() ? { jev: true as const } : {})}
    />
  )
}
