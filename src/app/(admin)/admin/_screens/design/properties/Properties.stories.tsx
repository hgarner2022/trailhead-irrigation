import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ReactNode } from "react"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"
import type { AdminSection } from "@/components/blocks/AdminShell"
import { DesignShell } from "../DesignShell"
import { expectTablesFitTheirCards } from "../fit-the-card"
import { CustomerProperties } from "./CustomerProperties"
import { JobMissingAddress, QuoteMissingAddress } from "./MissingAddress"

// A customer's addresses in the office, for Hannah's review (docs/plans/2026-12-30-property-addresses-plan.md). Every story is clickable and nothing is saved anywhere. Type "950", "123" or
// "311" in a Street box to see the list; "1200 Pearl" is outside the six towns. At 1280 and at 375.

const meta = {
  title: "Admin/Property addresses",
  component: CustomerProperties,
  parameters: { layout: "fullscreen", docs: { description: { component: "Correct a street, add a second property, choose which property a job is at, and what a job and a quote show while the address is missing. Clickable; nothing is saved. Try typing 950, 123 or 1200 Pearl in a Street box." } } },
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
/** The Property card is low on a phone: these stories open on it. */
const toTheCard = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  await waitFor(() => expect(canvasElement.querySelector("#property-h")).not.toBeNull())
  canvasElement.querySelector("#property-h")!.closest("section")!.scrollIntoView({ block: "start" })
}
const shell = (current: AdminSection, page: ReactNode) =>
  function Shell() {
    return <DesignShell current={current}>{page}</DesignShell>
  }

/** 1. One property, as today, with Add property under it. Edit now opens with the address. */
export const OneProperty: Story = { name: "1. One property", globals: laptop }
export const OnePropertyPhone: Story = { ...OneProperty, name: "1. One property, phone", globals: phone, play: toTheCard }

/** 2. Edit: Street, Town and Zip code above the yard's own fields. Change the street to see what happens to the visits. */
export const EditAddress: Story = { name: "2. Edit the address", args: { editing: "pr-home" }, globals: laptop, play: toTheCard }
export const EditAddressPhone: Story = { ...EditAddress, name: "2. Edit the address, phone", globals: phone, play: toTheCard }

/** 3. Two properties: one row each, one open at a time. Each job says which property it is at. */
export const TwoProperties: Story = { name: "3. Two properties", args: { start: "two" }, globals: laptop, play: ({ canvasElement }) => expectTablesFitTheirCards(canvasElement) }
export const TwoPropertiesPhone: Story = { name: "3. Two properties, phone", args: { start: "two" }, globals: phone, play: toTheCard }

/** 4. Add property: the same fields, empty. */
export const AddProperty: Story = { name: "4. Add a property", args: { editing: "new" }, globals: laptop, play: toTheCard }
export const AddPropertyPhone: Story = { ...AddProperty, name: "4. Add a property, phone", globals: phone, play: toTheCard }

/** 5. New job from a customer with two properties: the property is chosen under the name, and the zones and the price follow it. */
export const NewJobChoose: Story = { name: "5. New job, choose the property", args: { start: "two", newJob: true }, globals: laptop }
export const NewJobChoosePhone: Story = { ...NewJobChoose, name: "5. New job, choose the property, phone", globals: phone }

/** 6. A customer whose address nobody has yet. */
export const CustomerMissing: Story = { name: "6. No address: the customer", args: { start: "missing" }, globals: laptop }
export const CustomerMissingPhone: Story = { ...CustomerMissing, name: "6. No address: the customer, phone", globals: phone, play: toTheCard }

/** 7. A job with no address: Add address leads and Schedule comes back once it is in. */
export const JobMissing: Story = { name: "7. No address: a job", render: shell("jobs", <JobMissingAddress />), globals: laptop }
export const JobMissingPhone: Story = { ...JobMissing, name: "7. No address: a job, phone", globals: phone }

/** 8. A quote with no address cannot be sent, so "Address needed" never reaches the customer. Press Send a quote: it asks for the address, then goes on to the send. */
export const QuoteMissing: Story = { name: "8. No address: a quote", render: shell("quotes", <QuoteMissingAddress />), globals: laptop }
export const QuoteMissingPhone: Story = { ...QuoteMissing, name: "8. No address: a quote, phone", globals: phone }

/** 9. Add address, the one small window the customer, the job and the quote open. */
export const AddAddress: Story = { name: "9. Add address", render: shell("quotes", <QuoteMissingAddress asking />), globals: laptop }
export const AddAddressPhone: Story = { ...AddAddress, name: "9. Add address, phone", globals: phone }

/** 10. A technician reads the properties and changes nothing. */
export const Tech: Story = { name: "10. As a technician", args: { start: "two", tech: true }, globals: laptop, play: async ({ canvasElement }) => {
  await expect(within(canvasElement).queryByRole("button", { name: "Add property" })).not.toBeInTheDocument()
  await expect(within(canvasElement).queryByText("4417")).not.toBeInTheDocument()
} }

// The paths, pressed (not in the sidebar, run by `npm run test:stories`).

export const PlayCorrectAStreet: Story = {
  args: { editing: "pr-home" }, globals: laptop, tags: HIDDEN,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const street = await c.findByRole("combobox", { name: "Street" })
    await expect(c.queryByText(/visits ahead/)).not.toBeInTheDocument()
    await userEvent.clear(street)
    await userEvent.click(c.getByRole("button", { name: "Save" }))
    await expect(await c.findByText("Add the street.")).toBeInTheDocument()
    await userEvent.type(street, "950 spruce")
    await userEvent.click(await c.findByRole("option", { name: /950 Spruce St/ }))
    await expect(c.getByLabelText("Town")).toHaveValue("Louisville")
    await expect(c.getByLabelText("Zip code")).toHaveValue("80027")
    await expect(c.getByText(/3 visits ahead move to this address\. Nobody is notified\./)).toBeInTheDocument()
    await userEvent.click(c.getByRole("button", { name: "Save" }))
    await expect(await c.findByText("950 Spruce St, Louisville, CO 80027")).toBeInTheDocument()
  },
}

export const PlayAddASecond: Story = {
  args: { editing: "new" }, globals: laptop, tags: HIDDEN,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const street = await c.findByRole("combobox", { name: "Street" })
    await userEvent.type(street, "480 briggs street")
    await userEvent.type(c.getByLabelText("Zip code"), "80516")
    await expect(c.getByLabelText("Town")).toHaveValue("Erie")
    await userEvent.click(within(c.getByRole("region", { name: "Property" })).getByRole("button", { name: "Add property" }))
    await expect(await c.findByText("This customer already has 480 Briggs St.")).toBeInTheDocument()
    await userEvent.clear(street)
    await userEvent.type(street, "1200 pearl")
    await userEvent.click(await c.findByRole("option", { name: /1200 Pearl St/ }))
    await expect(await c.findByText(/We don't serve Boulder yet/)).toBeInTheDocument()
    await userEvent.clear(street)
    await userEvent.type(street, "311 s public")
    await userEvent.click(await c.findByRole("option", { name: /311 S Public Rd/ }))
    await userEvent.click(within(c.getByRole("region", { name: "Property" })).getByRole("button", { name: "Add property" }))
    await expect(await c.findByRole("heading", { name: "Properties" })).toBeInTheDocument()
  },
}

export const PlayChooseTheProperty: Story = {
  args: { start: "two", newJob: true }, globals: laptop, tags: HIDDEN,
  play: async () => {
    await expect(await screen.findByRole("radio", { name: /480 Briggs St, Erie/ })).toBeChecked()
    await userEvent.selectOptions(screen.getByLabelText("What are we doing?"), screen.getByRole("option", { name: /turn-on/i }))
    await expect(await screen.findByLabelText("Zones")).toHaveValue(8)
    await userEvent.click(screen.getByRole("radio", { name: /311 S Public Rd, Lafayette/ }))
    await waitFor(() => expect(screen.getByLabelText("Zones")).toHaveValue(5))
  },
}

export const PlaySendAsksForTheAddress: Story = {
  render: shell("quotes", <QuoteMissingAddress />), globals: laptop, tags: HIDDEN,
  play: async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByRole("button", { name: "Send a quote" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Add address" }))
    await userEvent.click(dialog.getByRole("button", { name: "Save address" }))
    await expect(await dialog.findByText("Add the street.")).toBeInTheDocument()
    await userEvent.type(dialog.getByRole("combobox", { name: "Street" }), "123 trail")
    await userEvent.click(await dialog.findByRole("option", { name: /123 Trailhead Way/ }))
    await userEvent.click(dialog.getByRole("button", { name: "Save address" }))
    const send = await screen.findByRole("dialog", { name: "Send a quote" })
    await expect(send).toHaveTextContent("123 Trailhead Way")
    await expect(document.body).not.toHaveTextContent("Address needed")
  },
}
