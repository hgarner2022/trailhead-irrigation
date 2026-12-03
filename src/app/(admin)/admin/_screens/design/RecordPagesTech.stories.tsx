import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ReactNode } from "react"
import { expect, userEvent, within } from "storybook/test"
import { DesignShell } from "./DesignShell"
import { CustomerPage } from "./CustomerPage"
import { customerPageOf } from "./customer-fixtures"
import { JobPageVisit } from "./JobPageVisit"
import { RecordNotFound } from "./RecordStates"

// A technician's job and customer pages (docs/plans/2026-11-30-panels-to-pages-plan.md, section 6, item 1). A tech sees only their own visits (Hannah, Dec 1 2026:
// a tech does every action an admin does): on the job page of one, the gate code and the access note and every button an admin has. A job that is
// not one of theirs is the not-found page. On a customer's page every action stays and the yard has no gate code, access note or contact phone. Pure screens over fixtures.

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
  await expect(c.getByRole("button", { name: "Mark complete" })).toBeInTheDocument()
  // a tech does every action an admin does: Edit, More and Cancel job stay (Hannah, Dec 1 2026)
  await expect(c.getAllByRole("button", { name: "Edit" }).length).toBeGreaterThan(0)
  await userEvent.click(c.getAllByRole("button", { name: "More" })[0]!)
  await expect(within(canvasElement.ownerDocument.body).getByRole("menuitem", { name: "Cancel job" })).toBeInTheDocument()
  await userEvent.keyboard("{Escape}")
}

/** Their own visit today: Mark complete and On my way, and every action an admin has; the gate code shows. */
export const TechJobToday: Story = { name: "Job page, own visit today", globals: laptop, render: () => jobs(<JobPageVisit start="today" />), play: techJob }
export const TechJobTodayPhone: Story = { name: "Job page, own visit today, phone", globals: phone, render: () => jobs(<JobPageVisit start="today" />), play: techJob }

/** Done and unpaid: Collect payment is the one button, and Billing keeps Remind (and Refund once there is a payment), as for an admin. */
export const TechJobDone: Story = {
  name: "Job page, own visit done",
  globals: laptop,
  render: () => jobs(<JobPageVisit start="done-unpaid" />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getByRole("button", { name: "Collect payment" })).toBeInTheDocument()
    await expect(c.getAllByRole("button", { name: "More" }).length).toBeGreaterThan(0)
  },
}

/** A job that is not one of their visits reads as not found. */
export const TechNotTheirs: Story = { name: "Job page, someone else's visit", globals: phone, render: () => jobs(<RecordNotFound section="jobs" />) }

const customer = () => (
  <DesignShell current="customers">
    <CustomerPage customer={{ ...customerPageOf("pass-holder"), lastVisit: "Oct 14" }} tech />
  </DesignShell>
)

/** A customer's page for a tech (Dec 3 2026): New job, Send a message and Check delivery stay; no Billing, no Unpaid or Card on file tile, no Edit, no gate code. */
export const TechCustomer: Story = {
  name: "Customer page",
  globals: laptop,
  render: customer,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.queryByText("4417")).toBeNull()
    await expect(c.queryByRole("heading", { name: "Billing" })).toBeNull()
    await expect(c.queryByText("Card on file")).toBeNull()
    await expect(c.queryByRole("button", { name: "Edit" })).toBeNull()
    await expect(c.getByRole("button", { name: "Check delivery" })).toBeInTheDocument()
  },
}
export const TechCustomerPhone: Story = { name: "Customer page, phone", globals: phone, render: customer }
