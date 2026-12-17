import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { DesignShell } from "../DesignShell"
import { MoneyInReport } from "./MoneyInReport"
import { ReportsPrototype } from "./ReportsPrototype"
import { WhoOwesUsReport } from "./WhoOwesUsReport"
import { WorkReport } from "./WorkReport"
import type { ReportId } from "./report-list"
import { JOBBER_MONTHS, TODAY, WORLD, WORLD_INVOICE_ROWS } from "./report-world"

// Reports, the prototype (Dec 16 2026; research in docs/plans/2026-12-14-reports-research.md, the decisions at its end): the home and five
// reports, each at 1280 (Laptop) and 375 (Phone), over ONE sample world (today is Thursday, Nov 12, 2026). Pure screens over fixtures:
// nothing is fetched, sent or exported to a server; Export downloads the table as a CSV in the browser.

const meta = { title: "Admin/Reports", parameters: { layout: "fullscreen", docs: { description: { component: "Reports as Jobber lays them out: a home that leads with money by month and lists the reports in groups, and each report as its own page with a date range, totals, a table with a total row, Columns and Export." } } } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }
/** the rail's count of past due invoices is the sample world's, so it agrees with Who owes us */
const shell = (children: React.ReactNode) => (
  <DesignShell current="reports" invoices={WORLD_INVOICE_ROWS}>
    {children}
  </DesignShell>
)
const page = (start: ReportId | null, globals: typeof laptop): Story => ({ globals, render: () => shell(<ReportsPrototype start={start} />) })

/** The home leads with money by month, the last 12 months each beside the same month a year earlier, with November marked "so far". Under it the four figures worth a glance, then the reports in groups. Reports is lit in the rail. */
export const Home: Story = {
  ...page(null, laptop),
  name: "Home",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole("link", { name: /Money in by month/ })).toHaveAttribute("href", "/admin/reports/money-in")
    const list = within(canvas.getByRole("navigation", { name: "Reports" }))
    await expect(list.getAllByRole("link").map((l) => l.querySelector("span span")?.textContent)).toEqual(["Money in", "Who owes us", "Work by service and town", "Quotes and requests", "Season Pass"])
    await expect(list.queryByText("Team")).toBeNull()
    const rail = canvasElement.querySelector("[data-slot=sidebar]") ?? canvasElement
    await expect(rail.querySelector("[aria-current=page]")?.textContent).toContain("Reports")
  },
}
export const HomePhone: Story = { ...page(null, phone), name: "Home, phone" }

/** Everything unpaid as of today, by how late: the four bands with their totals, then every unpaid invoice and every complete job with no invoice, the latest first. A band sets the Age filter and the total row follows it. */
export const WhoOwesUs: Story = {
  ...page("who-owes-us", laptop),
  name: "Who owes us",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvasElement.querySelector("[data-slot=data-grid-total]")?.textContent).toContain("$1,785")
    await expect(await canvas.findByRole("link", { name: "Nora Whitfield" })).toHaveAttribute("href", "/admin/invoices?invoice=i11")
    // a complete job nobody has invoiced opens the job
    await expect(canvas.getByRole("link", { name: "Tessa Monroe" })).toHaveAttribute("href", "/admin/jobs/j-u1")
  },
}
/** Pressing a band sets the Age filter, and the total row follows it. */
export const WhoOwesUsBand: Story = {
  ...page("who-owes-us", laptop),
  name: "Who owes us, a band pressed",
  play: async ({ canvasElement }) => {
    const total = () => canvasElement.querySelector("[data-slot=data-grid-total]")?.textContent
    await userEvent.click(await within(canvasElement).findByRole("button", { name: /Over 60 days/ }))
    await expect(total()).toContain("$145")
    await expect(total()).not.toContain("$1,785")
  },
}
export const WhoOwesUsPhone: Story = { ...page("who-owes-us", phone), name: "Who owes us, phone" }
/** The link from a Past due figure: the three late bands are already chosen. */
export const WhoOwesUsPastDue: Story = { name: "Who owes us, past due only", globals: laptop, render: () => shell(<WhoOwesUsReport unpaid={WORLD.unpaid} today={TODAY} initialBands={["1-30", "31-60", "over-60"]} />) }
/** Nobody owes anything. */
export const WhoOwesUsEmpty: Story = { name: "Who owes us, nothing unpaid", globals: laptop, render: () => shell(<WhoOwesUsReport unpaid={[]} today={TODAY} />) }

/** Opens By month on the last 12 months: each month's change against the month before and against the same month last year, as an amount and a percent with an arrow; the month that is not over says so. Jobber's months are named in the notice and in Counted by. */
export const MoneyIn: Story = {
  ...page("money-in", laptop),
  name: "Money in",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("radio", { name: "By month" })).toBeChecked()
    await expect(canvasElement.querySelector("[data-slot=jobber-notice]")?.textContent).toContain("Dec 2025 to Mar 2026 are from Jobber, counted by invoice date")
    const rows = canvasElement.querySelector("[data-slot=data-grid-table]")!.querySelectorAll("tbody tr")
    await expect(rows).toHaveLength(12)
    await expect(rows[0]?.textContent).toContain("November 2026, so far")
    await expect(rows[0]?.textContent).toContain("Month not over")
    await expect(rows[1]?.querySelectorAll("[data-slot=change-mark]")).toHaveLength(2)
  },
}
export const MoneyInPhone: Story = { ...page("money-in", phone), name: "Money in, phone" }
/** By week is the app's own payments only: Jobber's history has no weeks, and the notice says so. */
export const MoneyInByWeek: Story = { name: "Money in, by week", globals: laptop, render: () => shell(<MoneyInReport payments={WORLD.payments} jobber={JOBBER_MONTHS} today={TODAY} initialView="week" initialRange="this-year" />) }
export const MoneyInByWeekPhone: Story = { ...MoneyInByWeek, name: "Money in, by week, phone", globals: phone }
/** This year: January to March are Jobber's months, and the year before is too. */
export const MoneyInThisYear: Story = { name: "Money in, this year", globals: laptop, render: () => shell(<MoneyInReport payments={WORLD.payments} jobber={JOBBER_MONTHS} today={TODAY} initialRange="this-year" />) }

/** Revenue, visits and the average per visit by service, counted on complete visits and said so on screen. */
export const Work: Story = {
  ...page("work", laptop),
  name: "Work by service",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/Counted on complete visits/)).toBeVisible()
    const total = () => canvasElement.querySelector("[data-slot=data-grid-total]")?.textContent
    const before = total()
    await userEvent.click(canvas.getByRole("radio", { name: "By town" }))
    await expect(await canvas.findByRole("columnheader", { name: /Town/ })).toBeVisible()
    await expect(total()).toBe(before)
    // back to where the story opens, so the page a reader lands on is By service
    await userEvent.click(canvas.getByRole("radio", { name: "By service" }))
    await expect(await canvas.findByRole("columnheader", { name: /Service/ })).toBeVisible()
  },
}
export const WorkPhone: Story = { ...page("work", phone), name: "Work by service, phone" }
export const WorkByTown: Story = { name: "Work by town", globals: laptop, render: () => shell(<WorkReport visits={WORLD.visits} today={TODAY} initialBy="town" />) }
export const WorkByTownPhone: Story = { ...WorkByTown, name: "Work by town, phone", globals: phone }

/** Requests and what each became, quotes with Jobber's conversion rate and the days to a decision, then the months sent with dollars sent against dollars approved. */
export const Quotes: Story = { ...page("quotes", laptop), name: "Quotes and requests" }
export const QuotesPhone: Story = { ...page("quotes", phone), name: "Quotes and requests, phone" }

/** This season against last, and what became of last season's passes: carried on, a visit still ahead, or canceled. No renewal offer and nobody "not yet asked". */
export const SeasonPass: Story = {
  ...page("season-pass", laptop),
  name: "Season Pass",
  play: async ({ canvasElement }) => {
    await expect(canvasElement.textContent).not.toMatch(/renew|not yet asked/i)
    await expect(within(canvasElement).getByRole("heading", { name: "Season 2026's passes" })).toBeVisible()
  },
}
export const SeasonPassPhone: Story = { ...page("season-pass", phone), name: "Season Pass, phone" }

/** The whole prototype in one story: a row or a figure on the home opens its report in place, and "Reports" at the top of a report comes back. */
export const ClickThrough: Story = {
  name: "Click through",
  globals: laptop,
  render: () => shell(<ReportsPrototype walk />),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: /Who owes us/ }))
    await expect(await canvas.findByRole("button", { name: /Not yet due/ })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Reports" }))
    await expect(await canvas.findByRole("navigation", { name: "Reports" })).toBeVisible()
  },
}
export const ClickThroughPhone: Story = { name: "Click through, phone", globals: phone, render: () => shell(<ReportsPrototype walk />) }
