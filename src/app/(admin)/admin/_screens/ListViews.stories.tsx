import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { withFixtureContact } from "@/lib/admin/fixtures/contact"
import type { AdminData } from "@/lib/admin/types"
import { AdminShell } from "@/components/blocks/AdminShell"
import { CustomersScreen } from "./CustomersScreen"
import { DesignShell } from "./design/DesignShell"
import { InvoicesPage } from "./design/InvoicesPage"
import { INVOICE_ROWS } from "./design/invoice-fixtures"
import { ALL_QUOTE_FIXTURES } from "./design/quotes/quote-fixtures"
import { QUOTES_NOW } from "./design/quotes/quote-model"
import { QuotesList } from "./design/quotes/QuotesList"
import { REQUESTS_NOW, REQUEST_FIXTURES } from "./design/requests/request-model"
import { RequestsList } from "./design/requests/RequestsList"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import { JobsScreen } from "./JobsScreen"
import { PageHeader } from "@/components/blocks/PageHeader"
import { VISITS_TODAY, visitsData } from "./visits-fixture"
import { VisitsList } from "./VisitsList"

// The row of views on every list (docs/plans/2026-12-29-list-views-research.md), side by side. Each list opens on what still needs someone;
// finished, canceled and archived rows are one press away.

const meta = { title: "Admin/List views", parameters: { layout: "fullscreen" } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

const base = snapshot as AdminData
const contacts = withFixtureContact(base)
// two archived customers, so the Archived view has rows
const customers: AdminData = { ...contacts, clients: contacts.clients.map((c, i) => (i < 2 ? { ...c, archivedAt: "2026-11-06T17:00:00Z" } : c)) }
const user = { initials: "HG", name: "Hannah" }

const list = (render: () => React.ReactNode, tab: string): Story => ({
  globals: laptop,
  render: () => <>{render()}</>,
  play: async ({ canvas }) => {
    const view = await canvas.findByRole("tab", { name: new RegExp(`^${tab}`) })
    await userEvent.click(view)
    await expect(view).toHaveAttribute("aria-selected", "true")
  },
})
const onPhone = (story: Story): Story => ({ ...story, globals: phone, play: undefined })

export const ScheduleList: Story = list(
  () => (
    <AdminShell current="schedule" user={user}>
      <PageHeader title="Schedule" />
      <VisitsList data={visitsData} today={VISITS_TODAY} />
    </AdminShell>
  ),
  "Upcoming",
)
export const Jobs: Story = list(
  () => (
    <AdminShell current="jobs" user={user}>
      <JobsScreen data={jobsData} today={JOBS_TODAY} />
    </AdminShell>
  ),
  "Open",
)
export const Invoices: Story = list(
  () => (
    <DesignShell current="invoices">
      <InvoicesPage rows={INVOICE_ROWS} />
    </DesignShell>
  ),
  "Unpaid",
)
export const Quotes: Story = list(
  () => (
    <DesignShell current="quotes">
      <QuotesList quotes={ALL_QUOTE_FIXTURES} now={QUOTES_NOW} />
    </DesignShell>
  ),
  "Open",
)
export const Requests: Story = list(
  () => (
    <DesignShell current="requests">
      <RequestsList requests={REQUEST_FIXTURES} now={REQUESTS_NOW} onOpen={() => undefined} />
    </DesignShell>
  ),
  "Open",
)
export const Customers: Story = list(
  () => (
    <AdminShell current="customers" user={user}>
      <CustomersScreen data={customers} today="2026-11-12T19:56:30Z" />
    </AdminShell>
  ),
  "Current",
)

export const ScheduleListPhone: Story = onPhone(ScheduleList)
export const JobsPhone: Story = onPhone(Jobs)
export const InvoicesPhone: Story = onPhone(Invoices)
export const QuotesPhone: Story = onPhone(Quotes)
export const RequestsPhone: Story = onPhone(Requests)
export const CustomersPhone: Story = onPhone(Customers)
