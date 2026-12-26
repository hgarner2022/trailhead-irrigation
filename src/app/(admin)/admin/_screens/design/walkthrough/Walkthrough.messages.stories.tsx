import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { Walkthrough } from "./Walkthrough"
import { customerIdOf } from "./jobs-data"

// The office's Messages (Hannah, Dec 4 2026; Jobber's web app): an icon in the top bar, next to Search, with the count of conversations that wait for a reply. It opens the side drawer with the conversation list; a conversation opens
// in the same drawer with a way back, More, Call and the box at the bottom. It is the phone's own list, bubbles and box, in a second container. Home's Needs action has the same rows as the phone ("Nick Larson texted: ..."), a customer
// page's "Send a message" opens the drawer on that customer, and the customer page's Messages block and Notes and history show the reply. The replies are sample data; nothing is sent. Each story opens still; the (test) twins play.

const meta = { title: "Admin/Walkthrough (messages drawer)", component: Walkthrough, parameters: { layout: "fullscreen" } } satisfies Meta<typeof Walkthrough>
export default meta
type Story = StoryObj<typeof meta>
const laptop = { viewport: { value: "laptop", isRotated: false } }
const HIDDEN = ["!dev", "!autodocs"]
const body = (el: HTMLElement) => within(el.ownerDocument.body)
const badge = (el: HTMLElement) => Number(el.querySelector("[data-slot=messages-count]")?.textContent ?? 0)
const NICK = "Nick Larson texted: Gate will be unlocked."

/** Jobs, with the Messages icon in the top bar. */
export const MessagesIcon: Story = { name: "Messages icon", globals: laptop }
/** Home: the customers' texts that wait are rows of Needs action. */
export const HomeRows: Story = { name: "Home rows", globals: laptop, args: { start: { screen: "home" } } }

const openList = async (el: HTMLElement) => {
  await userEvent.click(await within(el).findByRole("button", { name: /^Messages(, \d+ unread)?$/ }))
  return within(await body(el).findByRole("dialog"))
}

/** The icon says 3; the drawer lists the conversations; Nick's opens in it; a text typed there goes in as a bubble; Back returns to the list. */
export const DrawerTest: Story = {
  name: "Drawer (test)",
  globals: laptop,
  tags: HIDDEN,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(badge(canvasElement)).toBe(3))
    const drawer = await openList(canvasElement)
    await expect(drawer.getByRole("searchbox", { name: "Search by name or street" })).toBeInTheDocument()
    await expect(drawer.getByRole("button", { name: /^Unread/ })).toBeInTheDocument()
    await expect(drawer.getByText("Unknown")).toBeInTheDocument()
    await userEvent.click(drawer.getByRole("button", { name: /^Nick Larson, unread/ }))
    await expect(await drawer.findByText("Gate will be unlocked.")).toBeInTheDocument()
    await waitFor(() => expect(badge(canvasElement)).toBe(2))
    // the links are not printed; the record button is under our bubble
    for (const p of canvasElement.ownerDocument.querySelectorAll("[data-slot=bubble][data-side=out] > p")) await expect(p.textContent).not.toMatch(/https?:/)
    await expect(drawer.getAllByRole("button", { name: "Open visit" }).length).toBeGreaterThan(0)
    await userEvent.type(drawer.getByRole("textbox", { name: "Text to Nick" }), "On the way.")
    await expect(drawer.getByText("63 of 160, one text")).toBeInTheDocument()
    await userEvent.click(drawer.getByRole("button", { name: "Send the text" }))
    await expect(await drawer.findByText("Hey, this is Ryan with Trailhead Lawn & Irrigation. On the way.")).toBeInTheDocument()
    await expect(drawer.getByRole("textbox", { name: "Text to Nick" })).toHaveValue("")
    await userEvent.click(drawer.getByRole("button", { name: /Messages/ }))
    await expect(await drawer.findByRole("button", { name: /^Nick Larson/ })).toBeInTheDocument()
  },
}

/** Home's row opens the drawer on that thread, and reading it takes the row and the icon's number down together. */
export const HomeRowOpensTheDrawerTest: Story = {
  name: "Home row opens the drawer (test)",
  globals: laptop,
  tags: HIDDEN,
  args: { start: { screen: "home" } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await waitFor(() => expect(c.queryAllByText(/ texted: /)).toHaveLength(3))
    await expect(badge(canvasElement)).toBe(3)
    await userEvent.click(await c.findByText(NICK))
    const drawer = within(await body(canvasElement).findByRole("dialog"))
    await expect(await drawer.findByRole("heading", { name: "Nick Larson" })).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(c.queryAllByText(/ texted: /)).toHaveLength(2))
    await expect(badge(canvasElement)).toBe(2)
    await expect(c.queryByText(NICK)).toBeNull()
  },
}

/** A customer's Send a message opens the drawer on their thread with the box focused; their page shows the reply in Messages and in Notes and history. */
export const CustomerSendAMessageTest: Story = {
  name: "Customer's Send a message (test)",
  globals: laptop,
  tags: HIDDEN,
  args: { start: { screen: "customer", id: customerIdOf("Nick Larson") } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByRole("heading", { level: 1, name: "Nick Larson" })).toBeInTheDocument()
    await expect(c.getAllByText("Replied by text").length).toBeGreaterThan(0)
    await expect(c.getByText("Replied by text: Gate will be unlocked.")).toBeInTheDocument()
    await userEvent.click(c.getAllByRole("button", { name: "Send a message" })[0]!)
    const drawer = within(await body(canvasElement).findByRole("dialog"))
    await expect(await drawer.findByRole("textbox", { name: "Text to Nick" })).toHaveFocus()
  },
}

/** A number no customer has: titled Unknown, no box, and New customer opens New job with the number filled in. */
export const UnknownNumberTest: Story = {
  name: "Unknown number (test)",
  globals: laptop,
  tags: HIDDEN,
  play: async ({ canvasElement }) => {
    const drawer = await openList(canvasElement)
    await userEvent.click(await drawer.findByRole("button", { name: /^Unknown/ }))
    await expect(await drawer.findByRole("heading", { name: "Unknown" })).toBeInTheDocument()
    await expect(drawer.queryByRole("textbox")).toBeNull()
    await userEvent.click(drawer.getByRole("button", { name: "New customer" }))
    await expect(await body(canvasElement).findByDisplayValue("(970) 555-0177")).toBeInTheDocument()
  },
}

/** A customer who texted STOP: the drawer's box is the office's refusal. */
export const OptedOutTest: Story = {
  name: "Opted out (test)",
  globals: laptop,
  tags: HIDDEN,
  play: async ({ canvasElement }) => {
    const drawer = await openList(canvasElement)
    await userEvent.click(await drawer.findByRole("button", { name: /^Bryan Foster/ }))
    await expect(await drawer.findByText("This customer replied STOP, so no texts can go until they reply START.")).toBeInTheDocument()
    await expect(drawer.queryByRole("textbox")).toBeNull()
  },
}
