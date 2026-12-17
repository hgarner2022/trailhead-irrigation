import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import type { RevenueFacts } from "@/lib/reports/revenue-facts"
import { AgedReceivablesReport } from "../design/reports/AgedReceivablesReport"
import { ReportsHome } from "../design/reports/ReportsHome"
import { RevenueReport } from "../design/reports/RevenueReport"
import { LIVE_REPORTS } from "../design/reports/report-list"
import { JOBBER_MONTHS, TODAY, WORLD, WORLD_REVENUE } from "../design/reports/report-world"
import { fakeActions } from "../invoices/invoices-fixture"

// The three Reports pages the live admin has (Dec 16 2026): the home, Revenue and Aged receivables, each at 1280 (Laptop) and 375 (Phone).
// They are the prototype's own components (`Admin/Reports`) given what the live pages give them: the facts `reports.revenue` answers, the
// unpaid items the one translator makes, only the reports that are real in the home's list, and the Invoices list's own actions (pretend
// ones here: nothing is sent). The other three reports stay prototypes in `Admin/Reports` until the owner has reviewed them.

const meta = { title: "Screens/Reports", parameters: { layout: "fullscreen", docs: { description: { component: "The Reports home, Revenue and Aged receivables as the live admin draws them, over fixtures in the shape the API answers." } } } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }
const shell = (children: React.ReactNode) => (
  <AdminShell current="reports" invoices={{ count: 5 }} user={{ initials: "HG", name: "Hannah" }}>
    {children}
  </AdminShell>
)
/** Jobber is still in use: two of the app's own months also hold paid Jobber invoices */
const WITH_JOBBER: RevenueFacts = { ...WORLD_REVENUE, jobber: { ...JOBBER_MONTHS, "2026-06": 1160, "2026-09": 580 } }
const NOTHING: RevenueFacts = { payments: [], jobber: {}, appStart: null }
const home = (revenue = WORLD_REVENUE, unpaid = WORLD.unpaid) => shell(<ReportsHome revenue={revenue} unpaid={unpaid} today={TODAY} reports={LIVE_REPORTS} />)
const aged = (unpaid = WORLD.unpaid) => shell(<AgedReceivablesReport unpaid={unpaid} today={TODAY} live={{ actions: fakeActions() }} />)

/** Revenue by month with the dollars above this year's bars, three figures as of today, and only the reports that are real. */
export const Home: Story = {
  globals: laptop,
  render: () => home(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const list = within(await canvas.findByRole("navigation", { name: "Reports" }))
    await expect(list.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/admin/reports/revenue", "/admin/reports/aged-receivables"])
    await expect(canvas.queryByText("Season Passes")).toBeNull()
    await waitFor(() => expect(canvasElement.querySelectorAll("[data-slot=bar-label]").length).toBeGreaterThan(8))
  },
}
export const HomePhone: Story = { name: "Home, phone", globals: phone, render: () => home() }
/** A new organization: no payments, no Jobber history, nothing unpaid. */
export const HomeEmpty: Story = { name: "Home, nothing yet", globals: laptop, render: () => home(NOTHING, []) }

/** By month on the last 12 months, Jobber's months named in the notice and in Counted by. */
export const Revenue: Story = { globals: laptop, render: () => shell(<RevenueReport revenue={WORLD_REVENUE} today={TODAY} />) }
export const RevenuePhone: Story = { name: "Revenue, phone", globals: phone, render: () => shell(<RevenueReport revenue={WORLD_REVENUE} today={TODAY} />) }
export const RevenueByWeek: Story = { name: "Revenue, by week", globals: laptop, render: () => shell(<RevenueReport revenue={WORLD_REVENUE} today={TODAY} initialView="week" initialRange="this-year" />) }
/** Jobber is still in use: a month of the app's own that also holds Jobber's paid invoices says so in Counted by, and the notice counts them. */
export const RevenueWithJobber: Story = {
  name: "Revenue, a month with Jobber's invoices too",
  globals: laptop,
  render: () => shell(<RevenueReport revenue={WITH_JOBBER} today={TODAY} />),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-slot=jobber-notice]")?.textContent).toContain("2 months of the app's own add Jobber's paid invoices")
    await expect(within(canvasElement).getAllByText("Day paid, plus Jobber by invoice date")).toHaveLength(2)
  },
}
export const RevenueEmpty: Story = { name: "Revenue, nothing yet", globals: laptop, render: () => shell(<RevenueReport revenue={NOTHING} today={TODAY} />) }

/** Everything unpaid by how late; an invoice opens its own page, a job with no invoice its job. Remind opens the Invoices list's own confirmation. */
export const AgedReceivables: Story = {
  name: "Aged receivables",
  globals: laptop,
  render: () => aged(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole("link", { name: "Nora Whitfield" })).toHaveAttribute("href", "/admin/invoices/i11")
    await expect(canvas.getByRole("link", { name: "Tessa Monroe" })).toHaveAttribute("href", "/admin/jobs/j-u1")
    await userEvent.click(canvas.getAllByRole("button", { name: "Remind" })[0]!)
    const dialog = within(await within(document.body).findByRole("dialog", { name: "Send a payment reminder" }))
    await expect(dialog.getByRole("button", { name: "Send the reminder" })).toBeVisible()
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }))
  },
}
export const AgedReceivablesPhone: Story = { name: "Aged receivables, phone", globals: phone, render: () => aged() }
export const AgedReceivablesEmpty: Story = { name: "Aged receivables, nothing unpaid", globals: laptop, render: () => aged([]) }
