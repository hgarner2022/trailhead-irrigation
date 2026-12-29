import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ComponentProps } from "react"
import { expect, within } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { EMPTY_SETTINGS } from "@/lib/admin/empty-settings"
import { AdminShell } from "@/components/blocks/AdminShell"
import { ScheduleScreen } from "./ScheduleScreen"
import type { VisitActions } from "./visit-actions-types"

// The live Schedule: the reviewed prototype screen (Week, Day, Month, List, the peek, Unscheduled, Map) over the app's own data, through `scheduleWorldOf`. `today` is pinned to 12:56 pm
// Mountain on Thursday, November 12, 2026, the same moment as the Home story, so the week is Monday the 9th. The map draws from OpenFreeMap tiles; without WebGL it shows its fallback.
// Without server actions (the catalog) a change stays on the calendar; the app's page hands it the visit actions.
const TODAY = "2026-11-12T19:56:30Z"
// The snapshot's visits have a day and a person but no start; the stories give each stop its time (8:00 and every two hours after) the way the app's own visits have one,
// and `AnyTimeWeek` keeps the snapshot as it is: a visit with a day and no time sits in the Any time strip.
// A visit of the app belongs to a job (the List shows only those), so each one gets its own.
const anyTime: AdminData = { ...(snapshot as AdminData), visits: (snapshot as AdminData).visits.map((v) => ({ ...v, jobId: `job_${v.id}` })) }
const data: AdminData = { ...anyTime, visits: anyTime.visits.map((v) => (v.startAt && v.stopOrder ? { ...v, startTime: `${String(8 + 2 * (v.stopOrder - 1)).padStart(2, "0")}:00` } : v)) }

// Only spring jobs on the calendar: an empty week in November.
const spring: AdminData = { ...data, visits: data.visits.slice(0, 6).map((v, i) => ({ ...v, startAt: `2027-04-2${7 + (i % 3)}T15:00:00Z`, status: "scheduled" as const, personId: "person_truck-1", personName: "Ryan Garner", stopOrder: i + 1 })) }

const nothingYet: AdminData = {
  organizationId: data.organizationId,
  syncedAt: TODAY,
  clients: [],
  visits: [],
  quotes: [],
  invoices: [],
  passes: [],
  monthTotals: [],
  attention: [],
  settings: EMPTY_SETTINGS,
  settingsChanges: [],
  messages: [],
}

const meta = {
  title: "Screens/Schedule",
  component: ScheduleScreen,
  parameters: { layout: "fullscreen" },
  args: { data, today: TODAY },
  render: (args) => (
    <AdminShell current="schedule" user={{ initials: "HG", name: "Hannah" }}>
      <ScheduleScreen {...args} />
    </AdminShell>
  ),
} satisfies Meta<typeof ScheduleScreen>
export default meta
type Story = StoryObj<typeof meta>

// Percy's Thursday blowout was moved to a must-be-home property: Waiting on customer on the block and in the peek, until they answer.
const waiting: AdminData = { ...data, visits: data.visits.map((v) => (v.clientName === "Percy" && v.startAt?.startsWith("2026-11-12") ? { ...v, waiting: true, timeBooked: true } : v)) }

const wide = { viewport: { value: "wide", isRotated: false } }
const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

async function waitForBlock(): Promise<HTMLElement> {
  for (let i = 0; i < 50; i += 1) {
    const b = document.querySelector<HTMLElement>('[data-slot="time-block-button"]')
    if (b) return b
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error("no block on the calendar")
}

/** The week: a column per day over the clock, every person's stops in their colour, the day's fill in the head. */
export const Week: Story = { globals: wide }

/** The same week at 1280. */
export const WeekLaptop: Story = { globals: laptop }

export const WeekPhone: Story = { globals: phone }

/** A visit with a day and no time (a one-off the office gave a day only) is in the Any time strip under the day head. */
export const AnyTimeWeek: Story = { args: { data: anyTime }, globals: wide }

/** A move that asked the customer to reply YES reads Waiting on customer on the block. */
export const WaitingOnCustomer: Story = {
  args: { data: waiting },
  globals: wide,
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByRole("button", { name: /waiting on customer/ })).length).toBeGreaterThan(0)
  },
}

/** The Day view: each person's day as a column, with the day's fill and the driving. */
export const Day: Story = { args: { defaultTab: "day", defaultDay: "2026-11-12" }, globals: wide }

export const DayPhone: Story = { args: { defaultTab: "day", defaultDay: "2026-11-12" }, globals: phone }

/** The Month: a cell per day with its count and towns; a day opens the Day view. */
export const Month: Story = { args: { defaultTab: "month" }, globals: wide }

export const MonthPhone: Story = { args: { defaultTab: "month" }, globals: phone }

/** The List view, the old Visits grid: the same columns and filters; a row opens the visit's peek. */
export const List: Story = {
  args: { defaultTab: "list" },
  globals: wide,
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("radio", { name: "List" })).toBeChecked()
  },
}

/** The List view on a phone: each visit is one card with the customer, service, status, day, time, who and the money word. */
export const ListPhone: Story = { args: { defaultTab: "list" }, globals: phone }

/** The List view on a phone with no visits yet. */
export const ListEmptyPhone: Story = { args: { defaultTab: "list", data: nothingYet }, globals: phone }

/** A click on a block opens its peek: the customer, the service, when, who, Edit, Mark complete (today or earlier) and Open job. */
export const PeekOpen: Story = {
  globals: wide,
  play: async ({ userEvent }) => {
    await userEvent.click(await waitForBlock())
    // the peek is a popover (a sheet on a phone), outside the story's own root
    await expect(await within(document.body).findByRole("button", { name: "Open job" })).toBeInTheDocument()
  },
}

export const PeekOpenPhone: Story = {
  globals: phone,
  play: async ({ userEvent }) => {
    await userEvent.click(await waitForBlock())
    await expect(await within(document.body).findByRole("button", { name: "Open job" })).toBeInTheDocument()
  },
}

/** The peek's More holds the rest of the visit's actions, the visit panel's own (Send a text, Not complete, and last Cancel visit or Cancel job); each opens that panel's dialog. */
export const PeekMore: Story = {
  args: { defaultTab: "day", defaultDay: "2026-11-12" },
  globals: wide,
  play: async ({ userEvent }) => {
    await userEvent.click(await waitForBlock())
    const body = within(document.body)
    await userEvent.click(await body.findByRole("button", { name: "More" }))
    await expect(await body.findByRole("menuitem", { name: "Send a text" })).toBeInTheDocument()
    await userEvent.click(await body.findByRole("menuitem", { name: /^Cancel (visit|job)$/ }))
    await expect(await body.findByRole("dialog")).toBeInTheDocument()
  },
}
export const PeekMorePhone: Story = { args: PeekMore.args, globals: phone, play: PeekMore.play }

// One person on the schedule: on the Day a visit is as wide as the calendar, so the peek has no room beside it and opens over the calendar's right edge.
const solo: AdminData = { ...data, visits: data.visits.filter((v) => v.personId === "person_truck-1"), settings: { ...data.settings, people: data.settings.people.filter((x) => x.id === "person_truck-1") } }
/** The bug of Dec 28 2026: with one person, a click on the Day selected the visit and showed nothing (the card was there, hidden). */
export const PeekOnePersonDay: Story = {
  args: { data: solo, defaultTab: "day", defaultDay: "2026-11-12" },
  globals: laptop,
  play: async ({ userEvent }) => {
    await userEvent.click(await waitForBlock())
    const card = await within(document.body).findByRole("complementary")
    await new Promise((r) => setTimeout(r, 300))
    await expect(card).toBeVisible()
    await expect(within(card).getByRole("button", { name: "Open job" })).toBeVisible()
  },
}

/** Unscheduled open beside the calendar: every visit with no day, each with its suggested time and a Schedule button. */
export const UnscheduledOpen: Story = {
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled \(\d+\)$/ }))
  },
}

export const UnscheduledOpenPhone: Story = {
  globals: phone,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled \(\d+\)$/ }))
  },
}

const noTray: AdminData = { ...data, passes: [], visits: data.visits.filter((v) => v.startAt) }

/** Unscheduled with every visit placed: "Every job has a day." and no Schedule button. */
export const UnscheduledEmpty: Story = {
  args: { data: noTray },
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled \(0\)$/ }))
    await expect(await canvas.findByText("Every job has a day.")).toBeInTheDocument()
  },
}

/** The Map panel: the day's stops as numbered pins in each person's colour. */
export const MapOpen: Story = {
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Map" }))
  },
}

/** An empty week: the grid is there with nothing on it. */
export const EmptyWeek: Story = { args: { data: spring, defaultDay: "2026-11-09", defaultTab: "week" }, globals: wide }

export const EmptyWeekPhone: Story = { args: { data: spring, defaultDay: "2026-11-09", defaultTab: "week" }, globals: phone }

/** No data at all: no people on the schedule, no visits. */
export const NoDataYet: Story = { args: { data: nothingYet }, globals: wide }

// A tech sees only their own visits (the API scopes them) and no address, phone or email.
const techData: AdminData = {
  ...data,
  // as the API gives it: the customer's own address, phone and email are not a tech's, but the street of the property of their own visit is (`canSeeYard`)
  clients: data.clients.map((c) => ({ ...c, address: undefined, phone: undefined, email: undefined, properties: c.address ? [{ id: `prop_${c.id}`, town: "Erie" as const, address: c.address, mustBeHome: false }] : undefined })),
  visits: data.visits.filter((v) => v.startAt?.startsWith("2026-11-12")).slice(0, 5).map((v) => ({ ...v, personId: "person_truck-2", personName: "Tech Two" })),
  passes: [],
}

/** A tech: their own visits only, no street on a block. */
export const Tech: Story = { args: { data: techData }, globals: wide }

export const TechPhone: Story = { args: { data: techData }, globals: phone }

/** The visit panel open over the week (a link with `?visit=`): the calendar keeps its columns; the panel is an overlay. */
const firstStop = data.visits.find((v) => v.startAt && v.status === "scheduled")!.id
export const PanelOpen: Story = { args: { defaultVisitId: firstStop }, globals: wide }

// Stories with the app's actions answered by pretend ones, so a drag reaches the same Move dialog, quiet move and toast the app has.
const done = { ok: true as const, data: undefined }
const fakeActions = {
  move: async () => ({ ok: true as const, data: { day: null, personId: null, startTime: null } }),
  putBack: async () => done,
  edit: async () => done,
  sendText: async () => done,
} as unknown as VisitActions

/** A drop that changes a visit with a booked time opens the Move dialog: "Move and text the customer" is the only way it texts. */
export const DropOpensMoveDialog: Story = {
  args: { data: { ...data, visits: data.visits.map((v) => ({ ...v, timeBooked: true })) }, visitActions: fakeActions },
  globals: wide,
}

/** A quiet drag (the same time, another person, no booked time): it moves at once with Notify the customer and Undo in the toast. */
export const QuietMove: Story = { args: { visitActions: fakeActions }, globals: wide }

/** New job from the header. */
export const NewJobFromTheHeader: Story = {
  globals: wide,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "New job" }))
    await expect(await within(document.body).findByRole("dialog")).toBeInTheDocument()
  },
}

// The server's offer rule (`schedule.suggest`) answered by a pretend action: the app's page hands the screen the real one. Five one-off visits with no day (the snapshot's own and four made so here, each a repair: a spring turn-on is never offered a November day): four get offered days, Reesa's has no open day in its service's dates
// (nothing is suggested for it). The days are in the week after Nov 12, 2026; `best` marks the rule's own day and each day carries its first open start.
const waitingVisits = data.visits.filter((v) => v.startAt && v.status === "scheduled").slice(0, 4)
const waitingIds = new Set(waitingVisits.map((v) => v.id))
const withTray: AdminData = {
  ...data,
  passes: [],
  visits: data.visits.map((v) => (waitingIds.has(v.id) ? { ...v, kind: "repair" as const, status: "unscheduled" as const, startAt: undefined, startTime: undefined, personId: undefined, personName: undefined, stopOrder: undefined, isPass: false, passId: undefined, jobId: `job_${v.id}` } : v)),
}
const offered = (best: string, others: string[], who = { id: "person_truck-1", name: "Ryan Garner" }) => [best, ...others].map((day, i) => ({ day, best: i === 0, start: i === 0 ? "10:30" : "09:00", end: i === 0 ? "11:30" : "10:00", personId: who.id, personName: who.name, added: i }))
const pretendSuggest: NonNullable<VisitActions["suggest"]> = async (ids) => ({
  ok: true,
  data: Object.fromEntries(ids.map((id, i) => [id, id === "v1" ? [] : offered(["2026-11-17", "2026-11-19", "2026-11-18"][i % 3]!, ["2026-11-16", "2026-11-20"])])),
})
const suggesting = { suggest: pretendSuggest } as unknown as VisitActions

/** Unscheduled with the server's suggestions: each row says the day, time and person the offer rule gives it; a row whose service has no open day says nothing. */
export const UnscheduledSuggestions: Story = {
  args: { data: withTray, visitActions: suggesting },
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled \(5\)$/ }))
    const lines = await within(document.body).findAllByText(/^Recommended: /)
    await expect(lines).toHaveLength(4)
    await expect(within(document.body).getAllByRole("button", { name: /^Schedule / })).toHaveLength(5)
  },
}

export const UnscheduledSuggestionsPhone: Story = { args: { data: withTray, visitActions: suggesting }, globals: phone, play: UnscheduledSuggestions.play }

// Jev on (docs/JEV.md): a pretend Jev puts every visit it is asked about on Monday the 16th or Friday the 20th, days the offer rule also gave them. The rule's own days are the 17th to the 19th.
const pretendJev: Exclude<ComponentProps<typeof ScheduleScreen>["jev"], true | undefined> = async (ids) =>
  ids.slice(0, 2).map((visitId, i) => ({ visitId, day: ["2026-11-16", "2026-11-20"][i]!, start: "09:00", end: "10:00", personId: "person_truck-1", personName: "Ryan Garner", added: 1 }))

/** Unscheduled with Jev on: two rows recommend the day Jev chose for them, in the same line; the others keep the rule's. */
export const UnscheduledJev: Story = {
  args: { data: withTray, visitActions: suggesting, jev: pretendJev },
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled \(5\)$/ }))
    const body = within(document.body)
    await expect(await body.findByText("Recommended: Mon, Nov 16 at 9:00 am · Ryan")).toBeInTheDocument()
    await expect(await body.findByText("Recommended: Fri, Nov 20 at 9:00 am · Ryan")).toBeInTheDocument()
    await expect(body.getAllByText(/^Recommended: /)).toHaveLength(4)
  },
}
export const UnscheduledJevPhone: Story = { args: UnscheduledJev.args, globals: phone, play: UnscheduledJev.play }

// Every active pass's visits that have no day, each with its own visit row (the live list holds only visits that have a row), beside the one-off jobs.
const seasonPasses = data.passes.filter((p) => p.status === "active").map((p) => ({ ...p, visits: p.visits.map((v) => (v.scheduledAt || v.completedAt ? v : { ...v, id: v.id ?? `season-${p.id}-${v.kind}` })) }))
const season: AdminData = {
  ...withTray,
  passes: seasonPasses,
  visits: [
    ...withTray.visits,
    ...seasonPasses.flatMap((p) =>
      p.visits.filter((v) => !v.scheduledAt && !v.completedAt).map((v): AdminData["visits"][number] => ({ id: v.id!, clientId: p.clientId, clientName: [p.firstName, p.lastName].filter(Boolean).join(" "), town: p.town, kind: v.kind, status: "unscheduled", isPass: true, passId: p.id, jobId: p.id, zones: p.zones } as unknown as AdminData["visits"][number])),
    ),
  ],
}

/** Early April: the season's pass visits wait in Unscheduled in groups by Preference, the one-off jobs first, the fall's groups folded; each spring row carries its Recommended time. */
export const UnscheduledSeason: Story = {
  args: { data: season, today: "2027-04-05T15:00:00Z", defaultDay: "2027-04-05", visitActions: { suggest: (async (ids) => ({ ok: true, data: Object.fromEntries(ids.map((id, i) => [id, offered(`2027-04-${15 + (i % 5)}`, [])])) })) satisfies NonNullable<VisitActions["suggest"]> } as unknown as VisitActions },
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled \(\d+\)$/ }))
    const body = within(document.body)
    await expect(await body.findByRole("button", { name: /^Late April/ })).toHaveAttribute("aria-expanded", "true")
    await expect(body.getByRole("button", { name: /^Mid October/ })).toHaveAttribute("aria-expanded", "false")
    await expect((await body.findAllByText(/^Recommended: /)).length).toBeGreaterThan(0)
    await expect(body.queryByRole("button", { name: /Schedule all/ })).toBeNull()
  },
}

export const UnscheduledSeasonPhone: Story = { args: UnscheduledSeason.args, globals: phone, play: UnscheduledSeason.play }

/** A screen with no way to ask (the catalog): the rows have no suggestion at all. */
export const UnscheduledNoSuggestions: Story = {
  args: { data: withTray },
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled \(5\)$/ }))
    await expect(within(document.body).queryByText(/^Recommended: /)).toBeNull()
  },
}

/** Schedule on a row opens the one Schedule dialog on the suggested day, with that day's start marked Recommended; the calendar stays free (any day, every half hour). Nothing is sent until a button says so. */
export const ScheduleDialogRecommended: Story = {
  args: { data: withTray, visitActions: suggesting },
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled \(5\)$/ }))
    // the first row that has a Recommended time (a row whose service has no open day has none)
    const [line] = await within(document.body).findAllByText(/^Recommended: /)
    await userEvent.click(within(line!.closest<HTMLElement>('[data-slot="unscheduled-row"]')!).getByRole("button", { name: /^Schedule / }))
    const dialog = await within(document.body).findByRole("dialog")
    await expect(await within(dialog).findByText("Recommended")).toBeInTheDocument()
    await expect(within(dialog).getByRole("button", { name: "Schedule and notify the customer" })).toBeEnabled()
  },
}

export const ScheduleDialogRecommendedPhone: Story = { args: { data: withTray, visitActions: suggesting }, globals: phone, play: ScheduleDialogRecommended.play }

// Time off from a person's name (the live Schedule): an admin presses anyone's name, a tech only their own. The actions here answer at once, as in Settings' stories.
const withTimeOff: AdminData = {
  ...data,
  timeOff: [
    { id: "off_1", personId: "person_truck-2", day: "2026-11-13", startTime: null, endTime: null, note: null },
    { id: "off_2", personId: "person_truck-1", day: "2026-11-12", startTime: "12:00", endTime: "14:00", note: "Dentist" },
  ],
}
const timeOffActions = {
  add: async () => ({ ok: true as const, data: { visitsInside: [{ id: "v1", label: "Cassie, Erie" }] } }),
  remove: async () => ({ ok: true as const, data: undefined }),
}
const techTimeOff: AdminData = { ...withTimeOff, visits: techData.visits, clients: techData.clients, passes: [] }

/** An admin: every name at the top of a column is a button, Time off for that person; pressing one opens the Time off dialog with the person fixed, their saved days listed with Remove, and the day of the column first. */
export const TimeOffFromAName: Story = {
  args: { data: withTimeOff, timeOffActions, defaultTab: "week", defaultDay: "2026-11-12" },
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click((await canvas.findAllByRole("button", { name: "Time off for Tech Two" }))[0]!)
    const dialog = await within(document.body).findByRole("dialog", { name: "Time off" })
    await expect(within(dialog).queryByRole("combobox", { name: "Person" })).toBeNull()
    await expect(within(dialog).getByRole("button", { name: /^Remove time off .*for Tech Two$/ })).toBeInTheDocument()
  },
}

/** The same at 375: the Day view's person heading is the button, 44 px tall. */
export const TimeOffFromANamePhone: Story = {
  args: { data: withTimeOff, timeOffActions, defaultTab: "day", defaultDay: "2026-11-12" },
  globals: phone,
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByRole("button", { name: /^Time off for / })).length).toBeGreaterThan(0)
  },
}

/** A tech: only their own name is a button; Ryan's stays plain text. */
export const TimeOffTech: Story = {
  args: { data: techTimeOff, timeOffActions, ownPersonId: "person_truck-2", defaultTab: "week", defaultDay: "2026-11-12" },
  globals: laptop,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole("button", { name: "Time off for Ryan Garner" })).toBeNull()
    await userEvent.click((await canvas.findAllByRole("button", { name: "Time off for Tech Two" }))[0]!)
    await expect(await within(document.body).findByRole("dialog", { name: "Request time off" })).toBeInTheDocument()
  },
}

export const TimeOffTechPhone: Story = {
  args: { data: techTimeOff, timeOffActions, ownPersonId: "person_truck-2", defaultTab: "day", defaultDay: "2026-11-12" },
  globals: phone,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Time off for Ryan Garner" })).toBeNull()
  },
}
