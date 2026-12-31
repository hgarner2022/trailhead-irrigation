import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, waitFor, within } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import { UndoToastProvider } from "@/components/blocks/Toast"
import type { AdminData } from "@/lib/admin/types"
import { JobScreen } from "./JobScreen"
import { JOBS_TODAY, billedJobId, cancelledLineJobId, overdueJobId, ownedJobId, paidJobId, passJobId, quoteJobId } from "./jobs-fixture"
import { jobPageData, withLateVisit, withReturnVisit, withVisitToday } from "./job-page-fixture"
import { JOE_EVENTS, JOE_MESSAGES, PASS_EVENTS, storyOf } from "./notes-fixture"

// The job as a page of its own, on the Jobs screen's fixtures (Stage 4 of docs/plans/2026-12-07-build-plan.md), each state at 1280 and 375:
// waiting on a quote, one visit scheduled, complete and unpaid, paid, an invoice out, past due, a canceled job, a Season Pass, a priced
// installation with a canceled line, and a tech's read. The prototype's pages are `Admin/Job page ...` under `design/`.

const body = within(document.body)
const meta = {
  title: "Screens/Job page",
  component: JobScreen,
  parameters: { layout: "fullscreen" },
  args: { data: jobPageData, today: JOBS_TODAY, jobId: ownedJobId },
  render: (args) => (
    <UndoToastProvider>
      <AdminShell current="jobs" user={{ initials: "HG", name: "Hannah" }}>
        <JobScreen {...args} />
      </AdminShell>
    </UndoToastProvider>
  ),
} satisfies Meta<typeof JobScreen>
export default meta
type Story = StoryObj<typeof meta>

const wide = { viewport: { value: "wide", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

/** Waiting on a quote: Add a line leads; the quote is opened from the aside. */
export const NeedsAQuote: Story = { args: { jobId: quoteJobId }, globals: wide }
export const NeedsAQuotePhone: Story = { args: { jobId: quoteJobId }, globals: phone }
const moreItems = async (userEvent: { click: (el: Element) => Promise<void>; keyboard: (keys: string) => Promise<void> }) => {
  const actions = document.querySelector<HTMLElement>('[data-slot="record-page-actions"]')!
  await userEvent.click(await within(actions).findByRole("button", { name: "More" }))
  await body.findByRole("menu")
  const items = body.getAllByRole("menuitem").map((i) => i.textContent)
  // shut again: a story ends with nothing open over the page
  await userEvent.keyboard("{Escape}")
  await waitFor(() => expect(body.queryByRole("menu")).toBeNull())
  return items
}
const openMore = async (userEvent: { click: (el: Element) => Promise<void> }) => {
  const actions = document.querySelector<HTMLElement>('[data-slot="record-page-actions"]')!
  await userEvent.click(await within(actions).findByRole("button", { name: "More" }))
}
/** One visit scheduled, before its day: the visit's own Move leads and Edit is beside it. Mark complete is not offered until the visit's day, and there is ONE cancel, Cancel job (the job has one visit), under More with Send a text, Add a line, New visit and Collect payment. */
export const Scheduled: Story = {
  args: { jobId: "job-a" },
  globals: wide,
  play: async ({ userEvent }) => {
    await expect(body.queryByRole("button", { name: "Mark complete" })).toBeNull()
    const items = await moreItems(userEvent)
    await expect(items).not.toContain("Mark complete")
    await expect(items).not.toContain("Cancel visit")
    await expect(items.filter((i) => i === "Cancel job")).toHaveLength(1)
  },
}
export const ScheduledPhone: Story = { ...Scheduled, globals: phone }
/** The same job on the visit's day: Mark complete leads, and More still has the one Cancel job. */
export const ScheduledToday: Story = {
  args: { jobId: "job-a", data: withVisitToday(jobPageData, "job-a") },
  globals: wide,
  play: async ({ userEvent }) => {
    await expect(await body.findByRole("button", { name: "Mark complete" })).toBeInTheDocument()
    const items = await moreItems(userEvent)
    await expect(items).not.toContain("Cancel visit")
    await expect(items.filter((i) => i === "Cancel job")).toHaveLength(1)
  },
}
export const ScheduledTodayPhone: Story = { ...ScheduledToday, globals: phone }
/** The one cancel's dialog: the visit's own (text the customer, or not), cancelling the whole job. */
export const CancelTheOneVisit: Story = {
  args: { jobId: "job-a" },
  globals: wide,
  play: async ({ userEvent }) => {
    await openMore(userEvent)
    await userEvent.click(await body.findByRole("menuitem", { name: "Cancel job" }))
    const dialog = within(await body.findByRole("dialog"))
    await expect(dialog.getByRole("button", { name: /^Cancel and (text|email) the customer$/ })).toBeInTheDocument()
  },
}
export const CancelTheOneVisitPhone: Story = { ...CancelTheOneVisit, globals: phone }
/** Late: the day passed and the visit was never marked complete; the prototype's banner, Late beside the pill, Mark complete leading. */
export const Late: Story = {
  args: { jobId: "job-a", data: withLateVisit(jobPageData, "job-a") },
  globals: wide,
  play: async () => expect(await body.findByText("This visit was Tue, Nov 10 and was never marked complete.")).toBeInTheDocument(),
}
export const LatePhone: Story = { args: { jobId: "job-a", data: withLateVisit(jobPageData, "job-a") }, globals: phone }
/** Complete and unpaid: Collect $145 leads and opens How is this paid?. */
export const CompleteUnpaid: Story = {
  args: { jobId: ownedJobId },
  globals: wide,
  play: async ({ userEvent }) => {
    await userEvent.click(await body.findByRole("button", { name: /^Collect \$/ }))
    await expect(await body.findByRole("heading", { name: "How is this paid?" })).toBeInTheDocument()
  },
}
export const CompleteUnpaidPhone: Story = { args: { jobId: ownedJobId }, globals: phone }
/** Paid by check: Paid in full, with the check number; no primary button. */
export const Paid: Story = { args: { jobId: paidJobId }, globals: wide }
export const PaidPhone: Story = { args: { jobId: paidJobId }, globals: phone }
/** An invoice is out: the Billing headline and the invoice's own row, linked once. */
export const InvoiceOut: Story = { args: { jobId: billedJobId }, globals: wide }
export const InvoiceOutPhone: Story = { args: { jobId: billedJobId }, globals: phone }
/** Past its due day. */
export const PastDue: Story = { args: { jobId: overdueJobId }, globals: wide }
export const PastDuePhone: Story = { args: { jobId: overdueJobId }, globals: phone }
/** A canceled job has no buttons. */
export const Canceled: Story = { args: { jobId: "job-h" }, globals: wide }
export const CanceledPhone: Story = { args: { jobId: "job-h" }, globals: phone }
/** A priced installation: part paid, a canceled line struck through, Edit on each live line. */
export const CancelledLine: Story = { args: { jobId: cancelledLineJobId }, globals: wide }
export const CancelledLinePhone: Story = { args: { jobId: cancelledLineJobId }, globals: phone }
/** A Season Pass, as the prototype's pass page: its visits as rows that open in place (the one ahead open, with its own Move), the season card, its lines; Change the pass, Send card link, Resend confirmation and Cancel pass in the header. */
export const SeasonPass: Story = {
  args: { jobId: passJobId },
  globals: wide,
  play: async () => {
    const visits = await body.findByRole("region", { name: "Visits" })
    const open = visits.querySelector<HTMLElement>('[data-slot="trip-row"][data-open="true"]')
    await expect(open).not.toBeNull()
    await expect(within(open!).getByText("When")).toBeInTheDocument()
    await expect(body.getByRole("button", { name: "Change the pass" })).toBeInTheDocument()
  },
}
export const SeasonPassPhone: Story = { args: { jobId: passJobId }, globals: phone }
/** A tech reads the whole job; the page has no job buttons. */
export const TechView: Story = { args: { jobId: ownedJobId, readOnly: true }, globals: wide }
export const TechViewPhone: Story = { args: { jobId: ownedJobId, readOnly: true }, globals: phone }

/** A job with a return visit: the one that draws a Visits card, each row opening that visit in place on the page, one at a time, with its own buttons, checklist, photos and notes. */
export const TwoVisits: Story = {
  args: { data: withReturnVisit(jobPageData, "job-d"), jobId: "job-d" },
  globals: wide,
  play: async ({ userEvent }) => {
    const visits = await body.findByRole("region", { name: "Visits" })
    const rows = [...visits.querySelectorAll<HTMLElement>('[data-slot="trip-row"] > button[aria-expanded]')]
    await expect(rows).toHaveLength(2)
    const shut = rows.find((r) => r.getAttribute("aria-expanded") === "false")!
    await userEvent.click(shut)
    await expect(shut).toHaveAttribute("aria-expanded", "true")
    await expect(visits.querySelectorAll('[data-slot="trip-row"][data-open="true"]')).toHaveLength(1)
  },
}
export const TwoVisitsPhone: Story = { args: { data: withReturnVisit(jobPageData, "job-d"), jobId: "job-d" }, globals: phone }
/** Two visits still ahead: both cancels stay. Cancel job (it ends it all) is in the header's More; Cancel visit (one trip) is in the open visit's own More. */
export const TwoVisitsAhead: Story = {
  args: { data: withReturnVisit(jobPageData, "job-a"), jobId: "job-a" },
  globals: wide,
  play: async ({ userEvent }) => {
    await expect(await moreItems(userEvent)).toContain("Cancel job")
    const open = (await body.findByRole("region", { name: "Visits" })).querySelector<HTMLElement>('[data-slot="trip-row"][data-open="true"]')!
    await userEvent.click(within(open).getByRole("button", { name: "More" }))
    await expect(await body.findByRole("menuitem", { name: "Cancel visit" })).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(body.queryByRole("menu")).toBeNull())
  },
}
export const TwoVisitsAheadPhone: Story = { ...TwoVisitsAhead, globals: phone }
/** A one-visit job has no Visits card: Property (gate code, must be home, access note, Edit), Past visits at the street, What's included with each line's description, and Photos grouped From the customer and Ours. */
export const OneVisitCards: Story = {
  args: { jobId: "job-d" },
  globals: wide,
  play: async () => {
    await expect(await body.findByRole("region", { name: "Property" })).toBeInTheDocument()
    await expect(body.getByText(/^Past visits at /)).toBeInTheDocument()
    await expect(body.getByText("Ours")).toBeInTheDocument()
    await expect(body.queryByRole("region", { name: "Visits" })).toBeNull()
  },
}
export const OneVisitCardsPhone: Story = { args: { jobId: "job-d" }, globals: phone }
/** A technician on their own visit (no readOnly): the Property facts with no Edit. */
export const TechOwnVisit: Story = { args: { jobId: "job-d", tech: true }, globals: wide }
export const TechOwnVisitPhone: Story = { args: { jobId: "job-d", tech: true }, globals: phone }

const withStory = (jobId: string, events: Parameters<typeof storyOf>[0], messages: Parameters<typeof storyOf>[1]): AdminData => ({
  ...jobPageData,
  jobs: jobPageData.jobs!.map((j) => (j.id === jobId ? { ...j, timeline: storyOf(events, messages, false) } : j)),
})
/** Notes and history in the aside: a pass job's story, newest first, with the add box. */
export const NotesAndHistory: Story = {
  args: { data: withStory(passJobId, PASS_EVENTS, []), jobId: passJobId },
  globals: wide,
  play: async () => {
    await expect(await body.findByText("Spring turn-on Preference changed from early May to late April")).toBeInTheDocument()
  },
}
export const NotesAndHistoryOneOff: Story = { args: { data: withStory(paidJobId, JOE_EVENTS, JOE_MESSAGES), jobId: paidJobId }, globals: wide }

// A job with no visit, no payment and no line: no Visits card (a one-visit job has none), and quiet lines under What's included and Billing.
const bareJob: AdminData = {
  ...jobPageData,
  visits: jobPageData.visits.filter((v) => v.jobId !== quoteJobId),
  jobs: (jobPageData.jobs ?? []).map((j) => (j.id === quoteJobId ? { ...j, lines: [], payments: [], total: 0 } : j)),
}
/** A job with no visits, no lines and no payments. */
export const NothingYet: Story = {
  args: { data: bareJob, jobId: quoteJobId },
  globals: wide,
  play: async () => {
    await expect(await body.findByText("No lines yet.")).toBeInTheDocument()
    await expect(body.queryByRole("region", { name: "Visits" })).toBeNull()
  },
}

// On my way was pressed at 9:12 am for the one visit of the job, which is today: the Active pill, "On my way sent 9:12 am" beside it (the text went),
// "Active since 9:12 am" in the band under the time, and Mark complete as the one primary action with no second On my way under More.
const activeData: AdminData = {
  ...jobPageData,
  visits: jobPageData.visits.map((v) => (v.jobId === "job-a" ? { ...v, scheduledOn: "2026-11-12", startAt: "2026-11-12T16:00:00Z", startTime: "09:00", startedAt: "2026-11-12T16:12:00Z", personId: "person_truck-1", personName: "Ryan Garner" } : v)),
  messages: [...jobPageData.messages, { id: "m-way", clientId: jobPageData.visits.find((v) => v.jobId === "job-a")!.clientId, visitId: jobPageData.visits.find((v) => v.jobId === "job-a")!.id, channel: "sms", kind: "on-the-way", body: "Hey, this is Ryan with Trailhead Lawn & Irrigation. I'm on the way.", at: "2026-11-12T16:12:00Z", status: "delivered" }],
}

/** Active: On my way was pressed and the visit is not complete. */
export const Active: Story = {
  args: { data: activeData, jobId: "job-a" },
  globals: wide,
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Active since 9:12 am")).toBeInTheDocument()
    await expect(await canvas.findByText("On my way sent 9:12 am")).toBeInTheDocument()
    await expect(await canvas.findByRole("button", { name: "Mark complete" })).toBeInTheDocument()
  },
}
export const ActivePhone: Story = { args: { data: activeData, jobId: "job-a" }, globals: phone }
