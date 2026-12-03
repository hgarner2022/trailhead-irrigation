import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ReactNode } from "react"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { DesignShell } from "./DesignShell"
import { CustomerPage } from "./CustomerPage"
import { customerPageOf } from "./customer-fixtures"
import { JobPage } from "./JobPage"
import { JobPagePass, TripsPage } from "./JobPageTrips"
import { JobPageVisit, ANDREA_LINES } from "./JobPageVisit"
import { PageLines } from "./PageLines"
import { RecordNotFound, RecordPageLoading } from "./RecordStates"
import { jobPageOf } from "./job-fixtures"
import { linesRule, type PageLine } from "./record-page-model"
import { passPageOf } from "./trip-fixtures"
import { Walkthrough } from "./walkthrough/Walkthrough"

// Step 1 of docs/plans/2026-11-30-panels-to-pages-plan.md: the job and customer PAGES as they would ship in place of the side panels. The features
// with no backend yet are hidden (the default, `unbuilt` off); the pieces only the panels had are in place (Last visit, Check delivery, Record phone
// opt-out, Call); the job page edits its lines and runs the visit's own buttons; not found and loading; a job opened on one of its visits; and Home's
// visit peek. The technician's pages are Admin / Records as pages, tech. Pure screens over fixtures: nothing is sent.

const meta = {
  title: "Admin/Records as pages",
  parameters: { layout: "fullscreen", docs: { description: { component: "The job and customer pages as they ship in place of the side panels, at 1280 and 375, with the unbuilt prototype features hidden." } } },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const HIDDEN = ["!dev", "!autodocs"]
const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }
const jobs = (node: ReactNode) => <DesignShell current="jobs">{node}</DesignShell>
const ok = async () => ({ ok: true as const, data: 2 })

const andrea = { ...customerPageOf("pass-holder"), lastVisit: "Oct 14" }
const customer = () => <DesignShell current="customers"><CustomerPage customer={andrea} onCheckDelivery={ok} onOptOut={async () => ({ ok: true })} /></DesignShell>

/** None of the unbuilt features is drawn and the crumb is the parent list. */
const noUnbuilt = async (root: HTMLElement, crumb: string) => {
  const c = within(root)
  const header = await waitFor(() => root.querySelector<HTMLElement>("[data-slot=record-page-header]")!)
  await expect(within(header).getByRole("link", { name: new RegExp(`${crumb}$`) })).toHaveAttribute("href", `/admin/${crumb.toLowerCase()}`)
  for (const word of [/Archive/, /^Merge/, /Delete/, /New quote/, /Do not service/]) await expect(c.queryByRole("button", { name: word })).toBeNull()
  await expect(root.querySelector("#checklist-h")).toBeNull()
}

/** The one-visit job page as it ships: the visit's own buttons in the header (the visit panel's, today: Mark complete first, Move and Not complete beside it), the lines editable, no Checklist and no Delete job. */
export const JobPageShipped: Story = { name: "Job page", globals: laptop, render: () => jobs(<JobPageVisit start="today" />), play: ({ canvasElement }) => noUnbuilt(canvasElement, "Jobs") }
export const JobPageShippedPhone: Story = { name: "Job page, phone", globals: phone, render: () => jobs(<JobPageVisit start="today" />) }

/** The customer page as it ships: Call beside Send a message, Last visit at the top of Jobs, Check delivery on Messages and Record phone opt-out in Consent; no Archive, Merge, Delete, Do not service, Quotes or Photos. */
export const CustomerPageShipped: Story = {
  name: "Customer page",
  globals: laptop,
  render: customer,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await noUnbuilt(canvasElement, "Customers")
    await expect(c.getByText("Last visit")).toBeInTheDocument()
    await expect(c.getByRole("link", { name: "Call" })).toHaveAttribute("href", expect.stringMatching(/^tel:/))
    await expect(c.queryByRole("heading", { name: "Quotes" })).toBeNull()
    await userEvent.click(c.getByRole("button", { name: "Check delivery" }))
    await expect(await c.findByText("Checked 2.")).toBeInTheDocument()
    await userEvent.click(c.getByRole("button", { name: "Record phone opt-out" }))
    await expect(await within(document.body).findByText("Marketing opt-out recorded.")).toBeInTheDocument()
    await waitFor(() => expect(c.queryByRole("button", { name: "Record phone opt-out" })).toBeNull())
  },
}
export const CustomerPageShippedPhone: Story = { name: "Customer page, phone", globals: phone, render: customer }

/** What's included on an open repair: Add a line, Edit on each line (quantity, price each, Cancel line); a canceled line stays, struck through, and the total follows. */
export const LinesEditable: Story = { name: "Lines, editable", globals: laptop, render: () => jobs(<JobPageVisit start="scheduled" />) }
export const LinesEditableTest: Story = {
  name: "Lines, editable (test)",
  tags: HIDDEN,
  globals: laptop,
  render: () => jobs(<JobPageVisit start="scheduled" />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const body = within(document.body)
    const card = () => within(canvasElement.querySelector<HTMLElement>("[aria-labelledby=included-h]")!)
    await userEvent.click(await card().findByRole("button", { name: "Add a line" }))
    const add = await body.findByRole("dialog", { name: "Add a line" })
    await userEvent.type(within(add).getByLabelText("Name"), "Valve replacement")
    await userEvent.clear(within(add).getByLabelText("Price each"))
    await userEvent.type(within(add).getByLabelText("Price each"), "85")
    await userEvent.click(within(add).getByRole("button", { name: "Add a line" }))
    await waitFor(() => expect(card().getByText("$230")).toBeInTheDocument())
    await userEvent.click(card().getByRole("button", { name: "Edit Valve replacement" }))
    await userEvent.click(within(await body.findByRole("dialog", { name: "Edit Valve replacement" })).getByRole("button", { name: "Cancel line" }))
    await waitFor(() => expect(canvasElement.querySelector("[data-slot=page-line][data-canceled=true]")).not.toBeNull())
    await expect(card().getByText("$145", { selector: "dd" })).toBeInTheDocument()
    await expect(c.queryByText(/cannot change/)).toBeNull()
  },
}

const refused = (lines: readonly PageLine[], rule: ReturnType<typeof linesRule>, paid = 0) => <PageLines lines={lines} paid={paid} rule={rule} />
/** A canceled job: the plain list and the API's words, "This job is canceled, so its lines cannot change." */
export const LinesRefusedCanceled: Story = { name: "Lines, refused on a canceled job", globals: laptop, render: () => jobs(<JobPage job={jobPageOf("canceled")} included={refused(ANDREA_LINES.map((l) => ({ ...l, canceled: true })), linesRule({ isPass: false, canceled: true, total: 0, owed: 0 }))} />) }
/** A job paid in full: no Edit, no Add a line, "This job is paid in full, so its lines cannot change." */
export const LinesRefusedPaid: Story = { name: "Lines, refused when paid in full", globals: laptop, render: () => jobs(<JobPage job={jobPageOf("done-paid")} included={refused(ANDREA_LINES, linesRule({ isPass: false, canceled: false, total: 145, owed: 0 }), 145)} />) }
const PASS_LINES: PageLine[] = [{ id: "s", name: "Spring turn-on", quantity: 1, unitPrice: 145 }, { id: "f", name: "Fall blowout", quantity: 1, unitPrice: 115 }]
/** A Season Pass: its lines follow its visits, so the page points to the pass's own buttons in the API's words. */
export const LinesRefusedPass: Story = { name: "Lines, refused on a Season Pass", globals: laptop, render: () => jobs(<TripsPage data={passPageOf("ahead")} included={refused(PASS_LINES, linesRule({ isPass: true, canceled: false, total: 260, owed: 260 }))} />) }

/** The visit's own buttons on the page: Mark complete asks the day and turns the page to Collect payment; Not complete and Edit are the visit panel's own dialogs. */
export const VisitActions: Story = { name: "Visit actions on the page", globals: laptop, render: () => jobs(<JobPageVisit start="today" />) }
export const VisitActionsTest: Story = {
  name: "Visit actions on the page (test)",
  tags: HIDDEN,
  globals: laptop,
  render: () => jobs(<JobPageVisit start="today" />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const body = within(document.body)
    await userEvent.click(await c.findByRole("button", { name: "Not complete" }))
    const notDone = await body.findByRole("dialog", { name: "Why" })
    await userEvent.selectOptions(within(notDone).getByLabelText("Why"), "no-water")
    await userEvent.click(within(notDone).getByRole("button", { name: "Pick a new day" }))
    await expect(await c.findByRole("button", { name: "Schedule" })).toBeInTheDocument()
    await userEvent.click(within(canvasElement.querySelector<HTMLElement>("[data-slot=record-page-actions]")!).getByRole("button", { name: "Edit" }))
    await userEvent.click(within(await body.findByRole("dialog", { name: "Edit" })).getByRole("button", { name: "Cancel" }))
  },
}
export const VisitActionsMarkDoneTest: Story = {
  name: "Visit actions, Mark complete then collect (test)",
  tags: HIDDEN,
  globals: laptop,
  render: () => jobs(<JobPageVisit start="today" />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const body = within(document.body)
    await userEvent.click(await c.findByRole("button", { name: "Mark complete" }))
    await userEvent.click(within(await body.findByRole("dialog")).getByRole("button", { name: "Mark complete" }))
    await userEvent.click(await c.findByRole("button", { name: "Collect payment" }))
    await userEvent.click(await within(await body.findByRole("dialog", { name: "How is this paid?" })).findByRole("button", { name: /^Charge \$145/ }))
    await waitFor(() => expect(c.queryByRole("button", { name: "Collect payment" })).toBeNull(), { timeout: 4000 })
  },
}

/** `/admin/jobs/<id>?visit=<id>`: the Season Pass page with the spring visit (done, not the next one) open and scrolled into view. */
export const VisitInFocus: Story = {
  name: "Job opened on one visit",
  globals: laptop,
  render: () => jobs(<JobPagePass data={passPageOf("one-done")} defaultOpen="t1" />),
  play: async ({ canvasElement }) => {
    const rows = canvasElement.querySelectorAll("[data-slot=trip-row]")
    await expect(rows[0]).toHaveAttribute("data-open", "true")
    await expect(rows[1]).toHaveAttribute("data-open", "false")
  },
} as Story

/** An id that is not a job: the crumb back to Jobs, "That page is not here." and Back to Jobs. */
export const JobNotFound: Story = { name: "Job not found", globals: laptop, render: () => jobs(<RecordNotFound section="jobs" />) }
export const CustomerNotFoundPhone: Story = { name: "Customer not found, phone", globals: phone, render: () => <DesignShell current="customers"><RecordNotFound section="customers" /></DesignShell> }
/** While the record loads: grey shapes in the page's own frame, nothing that jumps. */
export const PageLoading: Story = { name: "Page loading", globals: laptop, render: () => jobs(<RecordPageLoading />) }
export const PageLoadingPhone: Story = { name: "Page loading, phone", globals: phone, render: () => jobs(<RecordPageLoading />) }

/** Home: a stop is a visit, so it opens the slim peek (Edit, Mark complete, Open job) over Home; Open job goes to the job's page. */
export const HomePeek: Story = { name: "Home, a visit peeks", globals: laptop, render: () => <Walkthrough start={{ screen: "home" }} /> }
export const HomePeekTest: Story = {
  name: "Home, a visit peeks (test)",
  tags: HIDDEN,
  globals: laptop,
  render: () => <Walkthrough start={{ screen: "home" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const stop = (await c.findAllByText(/^Bryan\b/))[0]!.closest("button")!
    await userEvent.click(stop)
    const peek = await waitFor(() => {
      const el = document.querySelector<HTMLElement>(".visit-peek")
      expect(el).not.toBeNull()
      return el!
    })
    await userEvent.click(within(peek).getByRole("button", { name: "Open job" }))
    await waitFor(() => expect(canvasElement.querySelector("[data-slot=walkthrough]")?.getAttribute("data-route")).toMatch(/^job:/))
  },
}
