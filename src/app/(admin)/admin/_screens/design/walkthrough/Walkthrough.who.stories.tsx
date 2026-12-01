import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { Walkthrough } from "./Walkthrough"

// The admin walk's guide (Dec 1 2026): Who are you? (Ryan or Tech Two), Desktop or Phone, and the steps in the order the work happens, with Messages and the empty
// and error states reached by clicking. Same walk as Walkthrough (clickable); these stories open it on the tech's side and on the two screens that are not routes.

const meta = {
  title: "Admin/Walkthrough (who are you)",
  component: Walkthrough,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Walkthrough>
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const HIDDEN = ["!dev", "!autodocs"]
const route = (canvasElement: HTMLElement) => canvasElement.querySelector("[data-slot=walkthrough]")?.getAttribute("data-route")

// Who are you? (Dec 1 2026): the guide at the top switches between Ryan and Tech Two and lists the steps, so the whole admin is one place.
export const TechTwo: Story = { name: "Tech Two, in the field", globals: laptop, args: { startWho: "tech" } }
// Ryan owns the office and runs a truck: on a phone his bar leads with My day and My week, which open his own visits in the field view (the Schedule and Jobs still show everyone).
export const RyanField: Story = { name: "Ryan, in the field", globals: laptop, args: { startWho: "ryanField" } }
export const RyanFieldTest: Story = {
  name: "Ryan in the field (test)",
  globals: laptop,
  tags: HIDDEN,
  args: { startWho: "ryanField" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await userEvent.click(await c.findByRole("button", { name: "On my way" }))
    // On my way asks first (Send and start); the dialog hides the guide until it is answered
    await userEvent.click(await within(document.body).findByRole("button", { name: "Send and start" }))
    const steps = within(await c.findByRole("list", { name: "Steps" }))
    await userEvent.click(steps.getByRole("button", { name: /At the visit/ }))
    await expect(await c.findByRole("button", { name: "Mark done" })).toBeInTheDocument()
    await userEvent.click(c.getByRole("button", { name: "Open the office" }))
    await expect(await c.findByRole("heading", { level: 1, name: "Jobs" })).toBeInTheDocument()
  },
}
export const MessagesStep: Story = { name: "Messages", globals: laptop, args: { startStep: "messages" } }
export const EmptyStates: Story = { name: "Empty states", globals: laptop, args: { startStep: "empty" } }
export const JobSituationsTest: Story = {
  name: "Job situations (test)",
  globals: laptop,
  tags: HIDDEN,
  args: { startStack: [{ screen: "jobs" }, { screen: "job", id: "marcus-repair" }] },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await userEvent.click(await c.findByRole("button", { name: "Refunded" }))
    await expect(await c.findAllByText(/refund/i)).not.toHaveLength(0)
    await userEvent.click(c.getByRole("button", { name: "Canceled" }))
    await expect(c.getByRole("button", { name: "Canceled" })).toHaveAttribute("aria-pressed", "true")
  },
}
export const WhoAreYouTest: Story = {
  name: "Who are you (test)",
  globals: laptop,
  tags: HIDDEN,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    // the office steps: Requests, a quote, the job, the schedule, the invoices, the receipt, customers
    // the guide sits in the shell, which is keyed by route, so each press looks the list up again
    const steps = { getByRole: (role: "button", o: { name: RegExp }) => within(c.getByRole("list", { name: "Steps" })).getByRole(role, o) }
    await c.findByRole("list", { name: "Steps" })
    for (const [label, expected] of [["Requests", "requests"], ["Quotes", "quotes"], ["Jobs", "job:andrea-repair"], ["Schedule", "schedule"], ["Invoices", "invoices"], ["Payment", "receipt:check|2210"], ["Customers", "customers"]] as const) {
      await userEvent.click(steps.getByRole("button", { name: new RegExp(label) }))
      await waitFor(() => expect(route(canvasElement)).toBe(expected))
    }
    // messages and the empty states replace the screen and the rail brings it back
    await userEvent.click(steps.getByRole("button", { name: /Messages/ }))
    await expect(await c.findByRole("heading", { name: "Booking confirmation" })).toBeInTheDocument()
    await userEvent.click(within(c.getByRole("list", { name: "Empty and error screens" })).getByRole("button", { name: /All empty screens/ }))
    await expect(await c.findByRole("heading", { name: "Empty and error states" })).toBeInTheDocument()
    for (const label of ["Home, nothing booked", "Home, a group with no visits", "Schedule, empty week", "Schedule, nothing unscheduled", "Reports, no data", "Settings, a new account", "A page that could not load", "An address that is not a page", "A job that is not there"]) {
      await userEvent.click(within(c.getByRole("group", { name: "Empty screen" })).getByRole("button", { name: label }))
      await waitFor(() => expect(canvasElement.querySelector("[aria-label='Empty screen, not clickable']")?.textContent).toBeTruthy())
    }
    // the job panel with nothing in it opens over the screen; it is closed before the rail is used
    await userEvent.click(within(c.getByRole("group", { name: "Empty screen" })).getByRole("button", { name: "A job with no visits, lines or payments" }))
    await expect(await within(document.body).findByText("No lines yet.")).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await userEvent.click((await c.findAllByRole("link", { name: /^Jobs/ }))[0]!)
    await waitFor(() => expect(c.queryByLabelText("Empty screen, not clickable")).toBeNull())
    // the tech: On my way on My day, then the visit, the week and the tech's own pages
    await userEvent.click(c.getByRole("button", { name: /Tech Two/ }))
    await expect(await c.findByRole("button", { name: "On my way" })).toBeInTheDocument()
    const tech = steps
    await userEvent.click(tech.getByRole("button", { name: /At the visit/ }))
    await expect(await c.findByRole("button", { name: "Mark done" })).toBeInTheDocument()
    await userEvent.click(tech.getByRole("button", { name: /My week/ }))
    await expect(await c.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
    await userEvent.click(tech.getByRole("button", { name: /Your job page/ }))
    await expect(await c.findByRole("button", { name: "Mark done" })).toBeInTheDocument()
    await userEvent.click(c.getByRole("button", { name: /Not your visit/ }))
    await expect(await c.findByText(/That page is not here/)).toBeInTheDocument()
    // and back to Ryan
    await userEvent.click(c.getByRole("button", { name: /Ryan, the office/ }))
    await expect(await c.findByRole("heading", { level: 1, name: "Jobs" })).toBeInTheDocument()
  },
}
