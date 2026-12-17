import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import { JobsScreen } from "./JobsScreen"
import { INVOICES_OUT } from "./jobs-grid-model"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"

// The panel is a dialog in a portal on the body, outside the story's canvas.
const body = within(document.body)

// Jobs at 12:56 pm Mountain on Thursday, November 12, 2026: a Season Pass the office sold with no card, the snapshot's passes, and
// the one-offs in every state: scheduled, needing a quote, complete and unpaid, done and paid, an invoice out, an invoice past its due day, a
// cancelled job, and an installation Ryan priced after walking the yard (one line canceled). The invoices that are out come first.
// The header carries "N invoices out" and New job; a tech sees no New job. The panel stories open one job over the grid (a drawer on
// a laptop, a sheet on a phone).

const meta = {
  title: "Screens/Jobs",
  component: JobsScreen,
  parameters: { layout: "fullscreen" },
  args: { data: jobsData, today: JOBS_TODAY },
  render: (args) => (
    <AdminShell current="jobs" user={{ initials: "HG", name: "Hannah" }}>
      <JobsScreen {...args} />
    </AdminShell>
  ),
} satisfies Meta<typeof JobsScreen>
export default meta
type Story = StoryObj<typeof meta>

const wide = { viewport: { value: "wide", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

/** The prototype's Jobs list on real rows: Job (the link), Customer with the street under it, Status, Visits, Total, Billing and Next; Status, Who, Billing and Job filters. An invoice past its due day on top, then the invoice that is out, then the rest by the day they were sold. */
export const Default: Story = {
  globals: wide,
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "New job" })).toBeInTheDocument()
    await expect(await canvas.findByRole("button", { name: "2 invoices out" })).toBeInTheDocument()
  },
}
export const Phone: Story = { globals: phone }

// A visit today and one whose day has passed, so Today and Late show beside Scheduled, Unscheduled and Complete.
const todayAndLate = {
  ...jobsData,
  visits: jobsData.visits.map((v) => (v.jobId === "job-a" ? { ...v, scheduledOn: "2026-11-12" } : v.jobId === "job-c" ? { ...v, status: "scheduled" as const, scheduledOn: "2026-11-10", personId: "person_truck-1", personName: "Ryan Garner" } : v)),
}

/** A visit today (Next says Today) and a visit whose day has passed (Late, with its day as Next). */
export const TodayAndLate: Story = {
  args: { data: todayAndLate },
  globals: wide,
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText("Today")).length).toBeGreaterThan(0)
    await expect((await canvas.findAllByText("Late")).length).toBeGreaterThan(0)
  },
}
export const TodayAndLatePhone: Story = { args: { data: todayAndLate }, globals: phone }

/** The Job filter open: Season Pass, then every service by its catalogue name (no band), then Other when a job has custom work. */
export const JobFilterOpen: Story = {
  globals: wide,
  play: async ({ canvas, userEvent }) => {
    // "Job" is also a column header, so take the one that opens a menu: the filter chip.
    const chips = await canvas.findAllByRole("button", { name: "Job" })
    const chip = chips.find((b) => b.getAttribute("aria-haspopup") === "menu")
    if (!chip) throw new Error("No Job filter chip")
    await userEvent.click(chip)
    const names = (await body.findAllByRole("menuitemcheckbox")).map((i) => i.textContent?.trim())
    await expect(names.slice(0, 5)).toEqual([
      "Season Pass",
      "Sprinkler repair visit",
      "Spring turn-on & system check",
      "Fall blowout & winterization",
      "Mid-season inspection & tune-up",
    ])
    await expect(names).toContain("Core aeration")
  },
}

/** No jobs yet. */
export const Empty: Story = {
  args: { data: { ...jobsData, jobs: [], visits: [], passes: [] } },
  globals: wide,
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("No jobs yet")).toBeInTheDocument()
  },
}

/** "N invoices out" applied: only the jobs with a invoice sent or past due, the oldest due day first. */
export const BillsOut: Story = { args: { defaultFilters: [{ column: "billing", values: [...INVOICES_OUT] }] }, globals: wide }

/** A tech reads the list and sees no New job. */
export const ReadOnly: Story = {
  args: { readOnly: true },
  globals: wide,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "New job" })).not.toBeInTheDocument()
  },
}

/** No jobs yet, on a phone: the card list's empty state. */
export const EmptyPhone: Story = { args: { data: { ...jobsData, jobs: [], visits: [], passes: [] } }, globals: phone }

// On my way was pressed at 9:12 am for the visit of today: the job reads Active (solid navy) in place of Today, and Status has Active to filter by.
const active = { ...jobsData, visits: jobsData.visits.map((v) => (v.jobId === "job-a" ? { ...v, scheduledOn: "2026-11-12", startAt: "2026-11-12T16:00:00Z", startTime: "09:00", startedAt: "2026-11-12T16:12:00Z", personId: "person_truck-1", personName: "Ryan Garner" } : v)) }

/** A job whose visit is Active: On my way was pressed and the visit is not complete yet. */
export const Active: Story = {
  args: { data: active },
  globals: wide,
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText("Active")).length).toBeGreaterThan(0)
  },
}
export const ActivePhone: Story = { args: { data: active }, globals: phone }

// Joe's check was refunded in full: his job reads Refunded (Hannah, Nov 19 2026: never Unpaid), and the Billing filter's Refunded shows it alone.
const refunded = {
  ...jobsData,
  jobs: jobsData.jobs!.map((j) => (j.id === "job-e" ? { ...j, money: undefined, payments: [...(j.payments ?? []), { id: "ref-joe", jobId: "job-e", visitId: "office-paid", amount: -145, method: "check", status: "succeeded" as const, paidOn: "2026-11-12", refundsPaymentId: "pay-joe" }] } : j)),
}

/** The Billing filter on Refunded: the one job whose payment came back in full. */
export const Refunded: Story = {
  args: { data: refunded, defaultFilters: [{ column: "billing", values: ["refunded"] }] },
  globals: wide,
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText("Refunded")).length).toBeGreaterThan(0)
  },
}
export const RefundedPhone: Story = { args: { data: refunded, defaultFilters: [{ column: "billing", values: ["refunded"] }] }, globals: phone }
