import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import type { RevenueFacts } from "@/lib/reports/revenue-facts"
import type { SeasonPassFacts } from "@/lib/reports/season-pass-facts"
import { AgedReceivablesReport } from "../design/reports/AgedReceivablesReport"
import { ProductsServicesReport } from "../design/reports/ProductsServicesReport"
import { QuotesReport } from "../design/reports/QuotesReport"
import { ReportsHome } from "../design/reports/ReportsHome"
import { RevenueReport } from "../design/reports/RevenueReport"
import { SeasonPassReport } from "../design/reports/SeasonPassReport"
import { LIVE_REPORTS } from "../design/reports/report-list"
import { QUOTE_SPECS, REQUEST_SPECS } from "../design/reports/report-quotes-world"
import { APP_START, JOBBER_MONTHS, TODAY, WORLD, WORLD_REVENUE, WORLD_WORK } from "../design/reports/report-world"
import { fakeActions } from "../invoices/invoices-fixture"
import { passGlanceOf } from "./reports-live"

// The Reports pages the live admin has (all of them since Dec 17 2026): the home, Revenue, Aged receivables, Products and services, Quotes
// and Season Pass, each at 1280 (Laptop) and 375 (Phone). They are the prototype's own components (`Admin/Reports`) given what the live pages
// give them: the facts `reports.revenue`, `reports.productsAndServices`, `reports.quotes` and `reports.seasonPass` answer, the unpaid items
// the one translator makes, the home's Season Passes figure from the Season Pass report's own model, and the Invoices list's own actions
// (pretend ones here: nothing is sent).

const meta = { title: "Screens/Reports", parameters: { layout: "fullscreen", docs: { description: { component: "The Reports home and the five reports as the live admin draws them, over fixtures in the shape the API answers." } } } } satisfies Meta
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
/** what `reports.seasonPass` answers on the sample day: the season rolls on November 1, so on Nov 12, 2026 it is 2027 */
const PASSES: SeasonPassFacts = { season: 2027, passes: WORLD.passes }
const NO_PASSES: SeasonPassFacts = { season: 2027, passes: [] }
/** the year after: last season's passes are Expired once their year is over (`passStatus` lapsed), and one that is finished but has not carried on yet says only where it came from */
const NEXT_YEAR: SeasonPassFacts = { season: 2027, passes: WORLD.passes.map((p, i) => (p.season === 2026 ? { ...p, expired: true, ...(i === 0 ? { next: undefined } : {}) } : p)) }
const home = (revenue = WORLD_REVENUE, unpaid = WORLD.unpaid, passes = PASSES) => shell(<ReportsHome revenue={revenue} unpaid={unpaid} today={TODAY} passes={passGlanceOf(passes)} reports={LIVE_REPORTS} />)
const aged = (unpaid = WORLD.unpaid) => shell(<AgedReceivablesReport unpaid={unpaid} today={TODAY} live={{ actions: fakeActions() }} />)

/** Revenue by month with the dollars above this year's bars, four figures as of today (the Season Passes of this season among them), and the five reports in Jobber's three groups. */
export const Home: Story = {
  globals: laptop,
  render: () => home(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const list = within(await canvas.findByRole("navigation", { name: "Reports" }))
    await expect(list.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/admin/reports/revenue", "/admin/reports/aged-receivables", "/admin/reports/products-and-services", "/admin/reports/season-pass", "/admin/reports/efficiency", "/admin/reports/quotes"])
    // the Season Passes figure is the Season Pass report's own count, and opens that report
    await expect(canvas.getByRole("link", { name: /Season Passes/ })).toHaveAttribute("href", "/admin/reports/season-pass")
    await expect(canvas.getByRole("link", { name: /Season Passes/ })).toHaveTextContent("27")
    await waitFor(() => expect(canvasElement.querySelectorAll("[data-slot=bar-label]").length).toBeGreaterThan(8))
  },
}
export const HomePhone: Story = { name: "Home, phone", globals: phone, render: () => home() }
/** A new organization: no payments, no Jobber history, nothing unpaid. */
export const HomeEmpty: Story = { name: "Home, nothing yet", globals: laptop, render: () => home(NOTHING, [], NO_PASSES) }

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

const products = (visits = WORLD_WORK, since: string | null = APP_START) => shell(<ProductsServicesReport visits={visits} since={since} today={TODAY} />)
const quotes = (q = QUOTE_SPECS, r = REQUEST_SPECS, since: string | null = APP_START) => shell(<QuotesReport quotes={q} requests={r} since={since} today={TODAY} />)
const passes = (facts = PASSES) => shell(<SeasonPassReport passes={facts.passes} season={facts.season} today={TODAY} />)

/** Revenue, visits and the average per visit by service, counted on complete visits; the switch groups the same visits by town, to the same total. */
export const ProductsAndServices: Story = {
  name: "Products and services",
  globals: laptop,
  render: () => products(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/Counted on complete visits/)).toBeVisible()
    await expect(await canvas.findByRole("cell", { name: "Spring turn-on" })).toBeVisible()
    const total = () => canvasElement.querySelector("[data-slot=data-grid-total]")?.textContent
    const before = total()
    await userEvent.click(canvas.getByRole("radio", { name: "By town" }))
    await expect(await canvas.findByRole("columnheader", { name: /Town/ })).toBeVisible()
    await expect(total()).toBe(before)
    await userEvent.click(canvas.getByRole("radio", { name: "By service" }))
    await expect(await canvas.findByRole("columnheader", { name: /Service/ })).toBeVisible()
  },
}
export const ProductsAndServicesPhone: Story = { name: "Products and services, phone", globals: phone, render: () => products() }
export const ProductsAndServicesEmpty: Story = { name: "Products and services, nothing yet", globals: laptop, render: () => products([], null) }

/** Requests by what each became, quotes with the conversion rate and the days to a decision, then the months sent. */
export const Quotes: Story = {
  globals: laptop,
  render: () => quotes(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("heading", { name: "Requests" })).toBeVisible()
    await expect(canvas.getByRole("heading", { name: "Quotes", level: 2 })).toBeVisible()
    await expect(await canvas.findByRole("columnheader", { name: /Month sent/ })).toBeVisible()
  },
}
export const QuotesPhone: Story = { name: "Quotes, phone", globals: phone, render: () => quotes() }
export const QuotesEmpty: Story = { name: "Quotes, nothing yet", globals: laptop, render: () => quotes([], [], null) }

/** This season against last, what became of last season's passes, and every pass: the customer's name opens the pass's job. */
export const SeasonPass: Story = {
  name: "Season Pass",
  globals: laptop,
  render: () => passes(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvasElement.textContent).not.toMatch(/renew|not yet asked/i)
    await expect(canvas.getByRole("heading", { name: "Season 2026's passes" })).toBeVisible()
    const first = WORLD.passes.find((p) => p.season === 2027)!
    await expect(await canvas.findByRole("link", { name: first.customer.name })).toHaveAttribute("href", `/admin/jobs/${first.id}`)
  },
}
export const SeasonPassPhone: Story = { name: "Season Pass, phone", globals: phone, render: () => passes() }
export const SeasonPassEmpty: Story = { name: "Season Pass, no passes yet", globals: laptop, render: () => passes(NO_PASSES) }
/** Once last season's year is over its passes read Expired (the app's word for a pass whose year has passed), and the Status filter offers it. */
export const SeasonPassNextYear: Story = { name: "Season Pass, last season's year is over", globals: laptop, render: () => passes(NEXT_YEAR) }
