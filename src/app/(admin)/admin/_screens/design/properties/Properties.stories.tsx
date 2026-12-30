import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"
import { DesignShell } from "../DesignShell"
import { expectTablesFitTheirCards } from "../fit-the-card"
import { CustomerProperties } from "./CustomerProperties"

// A customer with more than one property (docs/plans/2026-12-30-second-property-plan.md): two homes, or a customer who moved. The live customer page over sample data: clickable, and nothing is saved anywhere.
// Correcting one address is already live (Admin / Customer address). Type "950", "123" or "311" in the Address box to see the list. At 1280 and at 375.

const meta = {
  title: "Admin/Second property",
  component: CustomerProperties,
  parameters: { layout: "fullscreen" },
  args: { start: "one" },
  render: (args) => (
    <DesignShell current="customers">
      <CustomerProperties {...args} />
    </DesignShell>
  ),
} satisfies Meta<typeof CustomerProperties>
export default meta
type Story = StoryObj<typeof meta>

const HIDDEN = ["!dev", "!autodocs"]
const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }
/** The Property card is low on a phone: these stories open on it, clear of the bar at the top. */
const toTheCard = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  await waitFor(() => expect(canvasElement.querySelector("#property-h")).not.toBeNull())
  const to = canvasElement.querySelector("[data-slot=new-property]") ?? canvasElement.querySelector("#property-h")!.closest("section")!
  to.scrollIntoView({ block: "start" })
  window.scrollBy(0, -80)
}
const card = async (name: string) => within((await screen.findByRole("heading", { name })).closest("section")!)
const press = async (name: string) => userEvent.click((await card("Property")).getByRole("button", { name }))
const retype = async (box: HTMLElement, words: string) => (await userEvent.clear(box), await userEvent.type(box, words))

/** 1. One property, as today, with Add property under it. */
export const OneProperty: Story = { name: "1. One property", globals: laptop }
export const OnePropertyPhone: Story = { ...OneProperty, name: "1. One property, phone", globals: phone, play: toTheCard }

/** 2. Add property: the page's own fields, empty, the address first. */
export const AddProperty: Story = { name: "2. Add a property", globals: laptop, play: async (ctx) => (await press("Add property"), await toTheCard(ctx)) }
export const AddPropertyPhone: Story = { ...AddProperty, name: "2. Add a property, phone", globals: phone }

/** 3. Two properties: one row each, one open at a time. Each job says which property it is at. */
export const TwoProperties: Story = { name: "3. Two properties", args: { start: "two" }, globals: laptop, play: ({ canvasElement }) => expectTablesFitTheirCards(canvasElement) }
export const TwoPropertiesPhone: Story = { name: "3. Two properties, phone", args: { start: "two" }, globals: phone, play: toTheCard }

/** 4. New job from a customer with two properties: the property is chosen under the name, and the zones and the price follow it. */
export const NewJobChoose: Story = { name: "4. New job, choose the property", args: { start: "two", newJob: true }, globals: laptop }
export const NewJobChoosePhone: Story = { ...NewJobChoose, name: "4. New job, choose the property, phone", globals: phone }

/** 5. Changing the address of a home with visits already complete: it says they will show the new address, and offers Add property for somebody who moved. */
export const Moved: Story = {
  name: "5. They moved",
  globals: laptop,
  play: async (ctx) => {
    await press("Edit")
    await retype(await (await card("Property")).findByRole("combobox", { name: "Address" }), "950 spruce")
    await userEvent.click(await screen.findByRole("option", { name: /950 Spruce St/ }))
    await expect(await screen.findByText(/The 3 visits already complete here will show the new address/)).toBeInTheDocument()
    await toTheCard(ctx)
  },
}
export const MovedPhone: Story = { ...Moved, name: "5. They moved, phone", globals: phone }

/** 6. A customer with no property at all. */
export const NoProperty: Story = { name: "6. No property yet", args: { start: "none" }, globals: laptop }
export const NoPropertyPhone: Story = { ...NoProperty, name: "6. No property yet, phone", globals: phone, play: toTheCard }

/** 8. A Season Pass at each home: one dropdown of streets on the Season Pass card, one pass on screen at a time. */
const toThePasses = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const at = (await screen.findByRole("heading", { name: "Season Pass" })).closest("section")!
  await userEvent.click(within(at).getByRole("button", { name: "480 Briggs St, Erie" }))
  await userEvent.click(await screen.findByRole("menuitemradio", { name: "311 S Public Rd, Lafayette" }))
  await expect(await within(at).findByRole("button", { name: "311 S Public Rd, Lafayette" })).toBeInTheDocument()
  await expect(canvasElement.querySelectorAll("[data-slot=pass-season]")).toHaveLength(1)
  at.scrollIntoView({ block: "start" })
  window.scrollBy(0, -80)
}
export const TwoPasses: Story = { name: "8. A Season Pass at each home", args: { start: "two", passes: true }, globals: laptop, play: toThePasses }
export const TwoPassesPhone: Story = { ...TwoPasses, name: "8. A Season Pass at each home, phone", globals: phone }

/** 7. A technician reads the properties and changes nothing. */
export const Tech: Story = {
  name: "7. As a technician",
  args: { start: "two", tech: true },
  globals: laptop,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button", { name: "Add property" })).not.toBeInTheDocument()
    await expect(within(canvasElement).queryByText("4417")).not.toBeInTheDocument()
  },
}

// The paths, pressed (not in the sidebar, run by `npm run test:stories`).

export const PlayAddASecond: Story = {
  globals: laptop,
  tags: HIDDEN,
  play: async () => {
    await press("Add property")
    const c = await card("Property")
    const add = c.getByRole("button", { name: "Add property" })
    const box = c.getByRole("combobox", { name: "Address" })
    await expect(add).toBeDisabled()
    await userEvent.type(box, "480 briggs street")
    await userEvent.click(add)
    await expect(await c.findByText("This customer already has that address.")).toBeInTheDocument()
    await retype(box, "1200 pearl")
    await userEvent.click(await screen.findByRole("option", { name: /1200 Pearl St/ }))
    await expect(add).toBeDisabled()
    await retype(box, "311 s public")
    await userEvent.click(await screen.findByRole("option", { name: /311 S Public Rd/ }))
    await expect(c.getByLabelText("Town")).toHaveValue("Lafayette")
    await userEvent.click(add)
    await expect((await card("Properties")).getByText("311 S Public Rd")).toBeInTheDocument()
  },
}

export const PlayMovedAddsInstead: Story = {
  ...Moved,
  tags: HIDDEN,
  play: async (ctx) => {
    await Moved.play!(ctx)
    await userEvent.click(screen.getByRole("button", { name: "Add property" }))
    const c = await card("Property")
    await expect(c.getByText(/480 Briggs St, Erie/)).toBeInTheDocument()
    await expect(c.getByRole("combobox", { name: "Address" })).toHaveValue("")
  },
}

export const PlayChooseTheProperty: Story = {
  args: { start: "two", newJob: true },
  globals: laptop,
  tags: HIDDEN,
  play: async () => {
    await expect(await screen.findByRole("radio", { name: /480 Briggs St, Erie/ })).toBeChecked()
    await userEvent.selectOptions(screen.getByLabelText("What are we doing?"), screen.getByRole("option", { name: /turn-on/i }))
    await expect(await screen.findByLabelText("Zones")).toHaveValue(8)
    await userEvent.click(screen.getByRole("radio", { name: /311 S Public Rd, Lafayette/ }))
    await waitFor(() => expect(screen.getByLabelText("Zones")).toHaveValue(5))
  },
}
