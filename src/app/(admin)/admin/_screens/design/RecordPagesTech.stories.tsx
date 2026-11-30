import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ReactNode } from "react"
import { expect, within } from "storybook/test"
import { DesignShell } from "./DesignShell"
import { CustomerPage } from "./CustomerPage"
import { customerPageOf } from "./customer-fixtures"
import { JobPageVisit } from "./JobPageVisit"
import { RecordNotFound } from "./RecordStates"

// A technician's job and customer pages (docs/plans/2026-11-30-panels-to-pages-plan.md, section 6, item 1). A tech sees only their own visits: on the
// job page of one, the gate code and the access note, and only the `collect` scope's buttons (Mark done, On my way on the day, Collect
// payment); no refund, reminder, edit, cancel or line change. A job that is not one of theirs is the not-found page. On a customer's page: no header
// actions, no Billing, no Edit, and the yard without its gate code, access note or contact phone. Pure screens over fixtures.

const meta = {
  title: "Admin/Records as pages, tech",
  parameters: { layout: "fullscreen", docs: { description: { component: "What Tech Two sees on a job page of their own visit and on a customer's page." } } },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }
const jobs = (node: ReactNode) => <DesignShell current="jobs">{node}</DesignShell>

const techJob = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const c = within(canvasElement)
  await expect(c.getByText("4417")).toBeInTheDocument()
  await expect(c.getByRole("button", { name: "Mark done" })).toBeInTheDocument()
  for (const name of ["Send a message", "Edit", "Cancel job", "More", "Add a line"]) await expect(c.queryByRole("button", { name })).toBeNull()
}

/** Their own visit today: Mark done and On my way; the gate code shows; the lines are a plain list. */
export const TechJobToday: Story = { name: "Job page, own visit today", globals: laptop, render: () => jobs(<JobPageVisit start="today" readOnly />), play: techJob }
export const TechJobTodayPhone: Story = { name: "Job page, own visit today, phone", globals: phone, render: () => jobs(<JobPageVisit start="today" readOnly />), play: techJob }

/** Done and unpaid: Collect payment is the one button; Billing has no Refund or Remind. */
export const TechJobDone: Story = {
  name: "Job page, own visit done",
  globals: laptop,
  render: () => jobs(<JobPageVisit start="done-unpaid" readOnly />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getByRole("button", { name: "Collect payment" })).toBeInTheDocument()
    await expect(c.queryByRole("button", { name: /Refund|Remind/ })).toBeNull()
  },
}

/** A job that is not one of their visits reads as not found. */
export const TechNotTheirs: Story = { name: "Job page, someone else's visit", globals: phone, render: () => jobs(<RecordNotFound section="jobs" />) }

const customer = () => (
  <DesignShell current="customers">
    <CustomerPage customer={{ ...customerPageOf("pass-holder"), lastVisit: "Oct 14" }} readOnly />
  </DesignShell>
)

/** A customer's page: the facts, jobs, Season Pass, Messages and Notes; no actions, Billing, Consent or gate code. */
export const TechCustomer: Story = {
  name: "Customer page",
  globals: laptop,
  render: customer,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.queryByText("4417")).toBeNull()
    await expect(c.queryByRole("heading", { name: "Billing" })).toBeNull()
    await expect(c.queryByRole("button", { name: "New job" })).toBeNull()
    await expect(c.queryByRole("button", { name: "Check delivery" })).toBeNull()
  },
}
export const TechCustomerPhone: Story = { name: "Customer page, phone", globals: phone, render: customer }
