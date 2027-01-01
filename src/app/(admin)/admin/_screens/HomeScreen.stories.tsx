import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, Attention, Visit } from "@/lib/admin/types"
import { expect, within } from "storybook/test"
import { EMPTY_SETTINGS } from "@/lib/admin/empty-settings"
import { AdminShell } from "@/components/blocks/AdminShell"
import { BUSY_NOW, BUSY_SEEN, busyYear } from "@/lib/admin/fixtures/needs-busy-year"
import { HomeScreen } from "./HomeScreen"

const STORE = "trailhead.home.today-view"

// `today` is pinned to 12:56 pm Mountain on Thursday, November 12, 2026: four
// minutes after the snapshot's sync, so the header reads "Updated 4 minutes
// ago". In season, that day has four scheduled blowouts with no window yet (all Ahead today). `busy` is the same day with eight
// visits in all three groups: two past their window, three ahead and three done (paid by Venmo, owed, and a invoice sent).
// The quiet November fixture has nothing today or this month: its next visits are three in April, so the day says nothing is booked, points at the Schedule and links to the next day.
const TODAY = "2026-11-12T19:56:30Z"
const snap = snapshot as AdminData
const groupedTexts: Attention = {
  kind: "jobs-failed",
  key: "group:message:twilio-auth",
  message: "6 texts could not be sent: Twilio rejected the account credentials. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in Vercel.",
  since: "2026-11-12T18:30:00Z",
  queueKind: "message",
  queueIds: ["q1", "q2", "q3", "q4", "q5", "q6"],
  members: ["q1", "q2", "q3", "q4", "q5", "q6"].map((id) => ({ kind: "jobs-failed" as const, key: `message@${id}`, message: "A message task is retrying", since: "2026-11-12T18:30:00Z" })),
}
const data: AdminData = { ...snap, attention: [groupedTexts, ...snap.attention.filter((a) => a.kind !== "jobs-failed")] }

/** November with nothing on: no visits today or for months, the next three in Erie on April 27, a done visit that is unpaid and no failed charge. */
const quiet: AdminData = {
  ...snap,
  visits: [
    ...snap.visits.filter((v) => v.status === "scheduled").slice(0, 3).map((v, i) => ({ ...v, id: `april-${i}`, town: "Erie" as const, personId: i === 2 ? "person_truck-2" : "person_truck-1", personName: i === 2 ? "Tech Two" : "Ryan Garner", startAt: `2027-04-27T${15 + i}:00:00Z`, scheduledOn: "2027-04-27", startTime: undefined, stopOrder: undefined })),
    ...snap.visits.filter((v) => v.status === "completed" && v.startAt?.startsWith("2026-11-10")).slice(0, 1),
  ],
  attention: snap.attention.filter((a) => a.kind === "pass-cancelled"),
}

const stop = (over: Partial<Visit>): Visit => ({
  id: "v", clientId: "c", clientName: "Percy Dunn", town: "Erie", kind: "repair", status: "scheduled", isPass: false, jobberUrl: "", jobId: "j", price: 145,
  scheduledOn: "2026-11-12", startAt: "2026-11-12T15:00:00Z", startTime: "08:00", personId: "person_truck-1", personName: "Ryan Garner", payments: [], ...over,
})
const doneToday = { status: "completed" as const, completedOn: "2026-11-12", personId: "person_truck-2", personName: "Tech Two" }
const busy: AdminData = {
  ...data,
  visits: [
    stop({ id: "b1", clientName: "Percy Dunn", stopOrder: 1 }),
    stop({ id: "b2", clientName: "Alicia Moss", town: "Firestone", kind: "blowout", price: 95, startTime: "10:00", startAt: "2026-11-12T17:00:00Z", stopOrder: 2 }),
    stop({ id: "b3", clientName: "Ethan Cole", kind: "blowout", price: 95, startTime: "13:00", startAt: "2026-11-12T20:00:00Z", stopOrder: 3 }),
    stop({ id: "b4", clientName: "Matthew Ames", town: "Longmont", startTime: "15:00", startAt: "2026-11-12T22:00:00Z", stopOrder: 4 }),
    stop({ id: "b5", clientName: "Rosa Vega", town: "Lafayette", ...doneToday, startTime: "08:00", startAt: "2026-11-12T15:00:00Z", payments: [{ id: "pay-b5", visitId: "b5", amount: 145, method: "venmo", status: "succeeded" }] }),
    stop({ id: "b6", clientName: "Sam Ortiz", town: "Louisville", kind: "blowout", price: 95, ...doneToday, startTime: "10:00", startAt: "2026-11-12T17:00:00Z" }),
    stop({ id: "b7", clientName: "Tina Lowe", town: "Broomfield", ...doneToday, startTime: "11:00", startAt: "2026-11-12T18:00:00Z", billSent: true }),
    stop({ id: "b8", clientName: "Uri Fox", town: "Louisville", personId: "person_truck-2", personName: "Tech Two", startTime: "14:00", startAt: "2026-11-12T21:00:00Z" }),
  ],
  attention: snap.attention.filter((a) => a.kind === "pass-cancelled"),
}

const nothingYet: AdminData = {
  organizationId: snap.organizationId,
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
  title: "Screens/Home",
  component: HomeScreen,
  parameters: { layout: "fullscreen" },
  args: { data, today: TODAY },
  // The By visit / By person choice is kept per browser; every story starts on By visit.
  beforeEach: () => {
    try {
      window.localStorage.removeItem(STORE)
    } catch {
      // storage blocked: nothing to clear
    }
  },
  render: (args) => (
    <AdminShell current="home" user={{ initials: "HG", name: "Hannah" }}>
      <HomeScreen {...args} />
    </AdminShell>
  ),
} satisfies Meta<typeof HomeScreen>
export default meta
type Story = StoryObj<typeof meta>

/** In season: the Today money strip, the four blowouts as Ahead today (no window yet), the map beside them and a grouped Needs action row. */
export const InSeason: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** A busy Thursday at 12:56 pm: two visits past their window, three ahead and three done, with Paid, Venmo, $95 unpaid and Invoice sent at the right of the done ones; By visit. */
export const Busy: Story = {
  args: { data: busy },
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** The same day By person: each person's visits in route order under their name, the stop number the map pin carries. */
export const ByPerson: Story = {
  args: { data: busy },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "By person" }))
    await expect(await canvas.findByRole("heading", { name: /Ryan Garner/ })).toBeInTheDocument()
  },
}

/** A tech opens the same day and reads it: the rows open the visit panel without its buttons, and Needs action has none. */
export const TechReadOnly: Story = {
  args: { data: busy, readOnly: true },
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** On a phone the strip is two rows of two, the toggle runs full width, the groups come first and the map folds under them. */
export const BusyPhone: Story = {
  args: { data: busy },
  globals: { viewport: { value: "phone", isRotated: false } },
}

export const ByPersonPhone: Story = {
  args: { data: busy },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "By person" }))
    await expect(await canvas.findByRole("heading", { name: /Tech Two/ })).toBeInTheDocument()
  },
}

/** November, nothing today: "Nothing booked today. Jobs with no day wait on the Schedule." with Open Schedule, and one line linking to the next day that has stops. */
export const QuietNovember: Story = {
  args: { data: quiet },
  globals: { viewport: { value: "wide", isRotated: false } },
}

export const QuietNovemberPhone: Story = {
  args: { data: quiet },
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** A job that is complete and unpaid: one row for the job, "Complete, unpaid", with the number in the message and a Collect button that opens its visit, where How is this paid? is the next step. */
const owedRow: Attention = { kind: "owed", key: "job-owed", jobId: "job-owed", visitId: "owed-visit", message: "Andrea's repair is complete, $145 unpaid", since: "2026-11-10T22:00:00Z" }
export const OwedRow: Story = {
  args: { data: { ...data, attention: [owedRow, ...data.attention] } },
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** A customer with a card: the day after Done, "Card not charged" with the amount on its button. Nothing charges until it is pressed. */
const notPressedRow: Attention = { kind: "charge-not-pressed", key: "v-np", jobId: "job-np", visitId: "v-np", amount: 145, message: "Card not charged for Andrea's repair, $145 unpaid", since: "2026-11-11T19:00:00Z" }
export const ChargeNotPressedRow: Story = {
  args: { data: { ...data, attention: [notPressedRow, ...data.attention] } },
  globals: { viewport: { value: "wide", isRotated: false } },
}
export const ChargeNotPressedRowPhone: Story = {
  args: { data: { ...data, attention: [notPressedRow, ...data.attention] } },
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** An invoice past its due day: the money line gains "1 invoice past due" and Needs action has the invoice's one row, "Invoice past due", with Remind. The job, which reads Invoice sent, has no owed row. */
const overdueBill = { id: "inv-overdue", jobId: "job-billed", number: "INV-2026-0007", amount: 145, tax: 0, total: 145, sentOn: "2026-10-22", dueOn: "2026-11-05", status: "overdue" as const, visitIds: [] }
const overdueRow: Attention = { kind: "overdue", key: "invoice-inv-overdue@2026-11-05", invoiceId: "inv-overdue", jobId: "job-billed", customerId: "c-andrea", message: "Andrea Reyes's invoice of $145 was due Nov 5", since: "2026-11-05T19:00:00Z" }
export const OverdueBill: Story = {
  args: {
    data: {
      ...data,
      jobs: [{ id: "job-billed", customerId: "c-andrea", kind: "repair", status: "open", source: "office", visitIds: [], invoice: overdueBill }],
      attention: [overdueRow, ...data.attention],
    },
  },
  globals: { viewport: { value: "wide", isRotated: false } },
}

export const NoDataYet: Story = {
  args: { data: nothingYet },
  globals: { viewport: { value: "wide", isRotated: false } },
}

export const Tablet: Story = {
  globals: { viewport: { value: "tablet", isRotated: false } },
}

export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
}

const inPlaceRows: Attention[] = [
  { kind: "not-closed", key: "b1", visitId: "b1", message: "Percy's repair on Nov 9 is late", since: "2026-11-09T15:00:00Z" },
  { kind: "unplaced", key: "b2", visitId: "b2", message: "Alicia's blowout is unscheduled", since: "2026-11-10T15:00:00Z" },
]

/** Needs action rows: each opens its record in the panel over Home (the unit tests press one; Storybook's link stub would leave the page), and the button beside it does the one thing. */
export const NeedsActionRows: Story = {
  args: { data: { ...busy, attention: inPlaceRows } },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: /Percy's repair/ })).toHaveAttribute("href", "/admin/schedule?visit=b1")
  },
}

/** With nothing waiting: "Nothing needs you." and no buttons. */
export const NothingNeedsYou: Story = {
  args: { data: { ...busy, attention: [] } },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Nothing needs you.")).toBeInTheDocument()
  },
}

export const NothingNeedsYouPhone: Story = {
  args: { data: { ...busy, attention: [] } },
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** Rows with their buttons on a phone: each row opens its record, the button beside it does the one thing. */
export const NeedsActionRowsPhone: Story = {
  args: { data: { ...busy, attention: inPlaceRows } },
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** Today with four visits all still ahead: Past its window and Complete today each say "No visits yet." as one quiet line. */
export const TodayGroupsEmpty: Story = {
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText("No visits yet.")).length).toBe(2)
  },
}

// Ryan pressed On my way for Ethan's 1:00 pm blowout at 12:41 pm: the row's pill reads Active in place of Scheduled; the groups and their words are unchanged.
const withActive: AdminData = { ...busy, visits: busy.visits.map((v) => (v.id === "b3" ? { ...v, startedAt: "2026-11-12T19:41:00Z" } : v)) }

/** Today with one Active visit (On my way pressed, not complete). */
export const ActiveVisit: Story = {
  args: { data: withActive },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Active")).toBeInTheDocument()
  },
}
export const ActiveVisitPhone: Story = { args: { data: withActive }, globals: { viewport: { value: "phone", isRotated: false } } }

/** The Active visit's panel: the Active pill, "Active since 12:41 pm" under its time, Mark complete leading and no second On my way under More. */
export const ActiveVisitPanel: Story = {
  args: { data: withActive, defaultVisitId: "b3" },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByText("Active since 12:41 pm")).toBeInTheDocument()
    await expect(await body.findByRole("button", { name: "Mark complete" })).toBeInTheDocument()
  },
}
export const ActiveVisitPanelPhone: Story = { args: { data: withActive, defaultVisitId: "b3" }, globals: { viewport: { value: "phone", isRotated: false } } }

/**
 * PROTOTYPE for Hannah's review (docs/plans/2027-01-01-home-needs-action-research.md): Needs action as one line per kind of work with its count and dollars, the most urgent first, and the news
 * folded under it as Updates. The rows are the shape of the simulated season's November (about 100 of them): the whole list fits under Today.
 */
export const NeedsGrouped: Story = {
  args: { data: { ...busy, attention: busyYear }, today: BUSY_NOW, needs: { updatesSeenAt: BUSY_SEEN } },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

/** The same with one line open: its rows, the longest waiting first, each with its one button. */
export const NeedsGroupedOpen: Story = {
  args: { data: { ...busy, attention: busyYear }, today: BUSY_NOW, needs: { updatesSeenAt: BUSY_SEEN, defaultOpen: ["past-due"] } },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

export const NeedsGroupedPhone: Story = { args: NeedsGrouped.args, globals: { viewport: { value: "phone", isRotated: false } } }
export const NeedsGroupedOpenPhone: Story = { args: { ...NeedsGroupedOpen.args, needs: { updatesSeenAt: BUSY_SEEN, defaultOpen: ["updates"] } }, globals: { viewport: { value: "phone", isRotated: false } } }
