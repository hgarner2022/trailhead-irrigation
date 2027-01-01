import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, SettingsChange } from "@/lib/admin/types"
import { EMPTY_SETTINGS } from "@/lib/admin/empty-settings"
import { AdminShell } from "@/components/blocks/AdminShell"
import { SettingsScreen } from "./SettingsScreen"

// `today` is pinned to 12:56 pm Mountain on Thursday, November 12, 2026, the
// same moment as the Home and Schedule stories. The snapshot already carries
// four logged changes from November 5 to 11; a change made in a story is
// stamped from `today`. The fixture's settings are the real starting values.
const TODAY = "2026-11-12T19:56:30Z"
const data = snapshot as AdminData

const more: SettingsChange[] = [
  { id: "sc5", at: "2026-11-12T15:10:00Z", who: "Ryan", field: "Ryan Garner repairs per day", from: "3", to: "4" },
  { id: "sc6", at: "2026-11-12T16:42:00Z", who: "Hannah", field: "Fall order", from: "Erie, Firestone, Longmont, Broomfield, Louisville, Lafayette", to: "Firestone, Erie, Longmont, Broomfield, Louisville, Lafayette" },
  { id: "sc7", at: "2026-11-12T18:03:00Z", who: "Hannah", field: "Renewal (email)", from: "On", to: "Off" },
]

const meta = {
  title: "Screens/Settings",
  component: SettingsScreen,
  parameters: { layout: "fullscreen" },
  args: { data, today: TODAY },
  render: (args) => (
    <AdminShell current="settings" user={{ initials: "HG", name: "Hannah" }}>
      <SettingsScreen {...args} />
    </AdminShell>
  ),
} satisfies Meta<typeof SettingsScreen>
export default meta
type Story = StoryObj<typeof meta>

const RYAN = "person_truck-1"
const TECH = "person_truck-2"

/** The People tab: everyone who works here, owners first, with their role, days, hours and most per day. */
export const People: Story = {
  globals: { viewport: { value: "laptop", isRotated: false } },
}

/** Settings, People as a list: one row a person with their picture or initials; a row opens that person's page. */
export const PeopleList: Story = {
  args: { defaultTab: "people" },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

/** The list on a phone: a card a person. */
export const PhonePeopleList: Story = {
  args: { defaultTab: "people" },
  globals: { viewport: { value: "phone", isRotated: false } },
}

// The live People row: the time off the API holds (one row a day) and the two server actions, which here answer at once.
const withTimeOff: AdminData = {
  ...data,
  timeOff: [
    { id: "off_1", personId: "person_truck-1", day: "2026-11-20", startTime: "12:00", endTime: "14:00", note: "Dentist" },
    { id: "off_2", personId: "person_truck-1", day: "2026-11-23", startTime: null, endTime: null, note: null },
  ],
}
const timeOffActions = {
  add: async () => ({ ok: true as const, data: { visitsInside: [{ id: "v1", label: "Cassie, Erie" }] } }),
  remove: async () => ({ ok: true as const, data: undefined }),
}

/** People with each person's Time off from the API: the days and hours listed, Remove beside each, and Add time off opening the Time off dialog; adding over a booked visit names it and says it stays. */
export const PeopleTimeOff: Story = {
  args: { data: withTimeOff, timeOffActions, defaultPerson: RYAN },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Fri, Nov 20, 12 to 2 pm")).toBeInTheDocument()
    await userEvent.click(await canvas.findByRole("button", { name: "Add time off for Ryan Garner" }))
    await userEvent.click(await within(document.body).findByRole("button", { name: "Add time off" }))
    await expect(await canvas.findByText(/1 visit is inside this time\. It stays where it is\. Cassie, Erie/)).toBeInTheDocument()
  },
}

/** The same row on a phone, People open. */
export const PhonePeopleTimeOff: Story = {
  args: { data: withTimeOff, timeOffActions, defaultPerson: RYAN },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Mon, Nov 23, all day")).toBeInTheDocument()
  },
}

// One person with a start point already found, one with none (their day is costed from Erie).
const withStart: AdminData = {
  ...data,
  settings: { ...data.settings, people: data.settings.people.map((p) => (p.id === "person_truck-1" ? { ...p, startAddress: "480 Briggs St, Erie, CO 80516", startPointFound: true } : p)) },
}

/** Each person's Start point: Ryan's found address, Tech Two's empty box; picking from the type-ahead marks one unsaved change and says the address is found after Save. */
export const PeopleStartPoint: Story = {
  args: { data: withStart, defaultPerson: RYAN },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("combobox", { name: "Ryan Garner start point" })).toHaveValue("480 Briggs St, Erie, CO 80516")
    await userEvent.click(canvas.getByRole("button", { name: /People$/ }))
    await userEvent.click(await canvas.findByRole("button", { name: "Tech Two" }))
    const box = await canvas.findByRole("combobox", { name: "Tech Two start point" })
    await userEvent.type(box, "480 Briggs")
    await userEvent.click(await canvas.findByRole("option", { name: /480 Briggs St/ }, { timeout: 5000 }))
    await expect(box).toHaveValue("480 Briggs St, Erie, CO 80516")
    await expect(await canvas.findByText("Found after Save. Until then, the Schedule counts their drive from Erie.")).toBeInTheDocument()
    await expect(await canvas.findByText(/1 unsaved change/)).toBeInTheDocument()
  },
}

/** The same at a phone width. */
export const PhonePeopleStartPoint: Story = {
  args: { data: withStart, defaultPerson: RYAN },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("combobox", { name: "Ryan Garner start point" })).toBeInTheDocument()
  },
}

const withCalendar: AdminData = {
  ...data,
  settings: { ...data.settings, people: data.settings.people.map((p) => (p.id === "person_truck-1" ? { ...p, hasCalendarFeed: true } : p)) },
}
const openAdvanced: NonNullable<Story["play"]> = async ({ canvas, userEvent }) => {
  for (const summary of await canvas.findAllByText("Advanced")) await userEvent.click(summary)
}

/** Under Advanced, each person's Calendar sync: Ryan's link is saved (dots, with Remove), Tech Two has none; a pasted link is masked, the box empties, and the unsaved line says On file, never the link. */
export const PeopleCalendarSync: Story = {
  args: { data: withCalendar, defaultPerson: RYAN },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async (context) => {
    const { canvas, userEvent } = context
    await openAdvanced(context)
    await expect(await canvas.findByRole("button", { name: "Remove Ryan Garner calendar sync" })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: /People$/ }))
    await userEvent.click(await canvas.findByRole("button", { name: "Tech Two" }))
    await openAdvanced(context)
    const box = await canvas.findByLabelText("Tech Two calendar sync")
    await expect(box).toHaveAttribute("type", "password")
    await userEvent.type(box, "http://getjobber.example/calendar.ics{Enter}")
    await expect(box).toHaveValue("")
    await expect(await canvas.findByText(/Tech Two calendar sync from None to On file/)).toBeInTheDocument()
    await expect(canvas.queryByText(/getjobber/)).toBeNull()
  },
}

/** The same at a phone width. */
export const PhonePeopleCalendarSync: Story = {
  args: { data: withCalendar, defaultPerson: RYAN },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: openAdvanced,
}

/** The Services tab: a short list, one line a service; `Screens/Settings, Services` has every state of it. */
export const Services: Story = {
  args: { defaultTab: "services" },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

/** Settings › Services, an open service's Crew checklist: rename, move, remove or add items. */
export const ServicesChecklist: Story = {
  args: { defaultTab: "services", defaultService: "repair" },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const first = (await canvas.findAllByRole("textbox", { name: "Sprinkler repair checklist item 1" }))[0]!
    await expect(first).toHaveValue("Run every zone")
    await userEvent.type(canvas.getByRole("textbox", { name: "New Sprinkler repair checklist item" }), "Check the rain sensor{Enter}")
    await expect(await canvas.findByRole("textbox", { name: "Sprinkler repair checklist item 6" })).toHaveValue("Check the rain sensor")
  },
}

/** On a phone the services are the same list of lines. */
export const ServicesPhone: Story = {
  args: { defaultTab: "services" },
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** Settings › Services, a price is Fixed or Hourly: repair is $145 an hour; switched to Fixed its line reads $145 and the change waits for Save. */
export const ServicesPriceUnit: Story = {
  args: { defaultTab: "services", defaultService: "repair" },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Price an hour")).toBeInTheDocument()
    await expect(canvas.getAllByText(/^\$145 an hour · /).length).toBeGreaterThan(0)
    await userEvent.click(canvas.getByRole("radio", { name: "Fixed" }))
    await expect(await canvas.findByText("1 unsaved change")).toBeInTheDocument()
    await expect(canvas.queryByText("Price an hour")).toBeNull()
  },
}

/** The same choice on a phone. */
export const ServicesPriceUnitPhone: Story = {
  args: { defaultTab: "services", defaultService: "repair" },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Price an hour")).toBeInTheDocument()
  },
}

/** The Billing tab: invoices are due in 14 days and sales tax is off, so the percent is not asked for. */
export const Billing: Story = {
  args: { defaultTab: "billing" },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

/** Sales tax switched on: the percent field appears. */
export const BillingWithSalesTax: Story = {
  args: { defaultTab: "billing" },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("checkbox", { name: "Collect Colorado sales tax" }))
    await expect(await canvas.findByRole("textbox", { name: "Sales tax percent" })).toBeInTheDocument()
  },
}

export const Messages: Story = {
  args: { defaultTab: "messages" },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

export const ApiKeys: Story = {
  args: { defaultTab: "keys" },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

/** Company settings: the business's name, phone, email and address in Jobber's own labels, which every text, email and customer page reads. */
export const Company: Story = {
  args: { defaultTab: "company" },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const phone = await canvas.findByRole("textbox", { name: "Phone number" })
    await expect(phone).toHaveValue("(970) 692-7270")
    await userEvent.clear(phone)
    await userEvent.type(phone, "303-555-0199")
    await userEvent.tab()
    await expect(phone).toHaveValue("(303) 555-0199")
    await expect(await canvas.findByText("1 unsaved change")).toBeInTheDocument()
  },
}

/** On a phone, Company settings open, with "Settings" to go back. */
export const PhoneCompany: Story = {
  args: { defaultTab: "company" },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("textbox", { name: "Zip code" })).toHaveValue("80516")
  },
}

/** Seven changes already logged, newest first under the tabs. */
export const WithChanges: Story = {
  args: { data: { ...data, settingsChanges: [...data.settingsChanges, ...more] } },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

/** Service area: each town's ZIP codes in one box under Jobber's label for a ZIP; the booking form, the Season Pass checkout and the public check read them. */
export const ServiceArea: Story = {
  args: { defaultTab: "serviceArea" },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const erie = await canvas.findByRole("textbox", { name: "Erie Zip code" })
    await expect(erie).toHaveValue("80516")
    await userEvent.clear(erie)
    await userEvent.type(erie, "80516 80514")
    await userEvent.tab()
    await expect(erie).toHaveValue("80514, 80516")
    await expect(await canvas.findByText("1 unsaved change")).toBeInTheDocument()
  },
}

/** On a phone, Service area open, with "Settings" to go back. */
export const PhoneServiceArea: Story = {
  args: { defaultTab: "serviceArea" },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("textbox", { name: "Longmont Zip code" })).toHaveValue("80501, 80503, 80504")
  },
}

/** On a phone Settings is a list of its seven entries; pressing one opens it with a way back. */
export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** On a phone, one entry open: People, with "Settings" to go back. */
export const PhoneEntry: Story = {
  args: { defaultTab: "people" },
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** The first change shows the save bar: the count, Discard and Save. */
export const Unsaved: Story = {
  args: { defaultPerson: TECH },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const name = await canvas.findByRole("textbox", { name: "Tech Two name" })
    await userEvent.clear(name)
    await userEvent.type(name, "Blowout truck{Enter}")
    await expect(await canvas.findByText("1 unsaved change")).toBeInTheDocument()
  },
}

/** On a phone, People is the first entry and opens like the others (it is already the selected one on a laptop). */
export const PhonePeopleOpens: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "People" }))
    await expect(await canvas.findByRole("button", { name: "Back to Settings from People" })).toBeVisible()
  },
}

/** A day that ends before it starts is named at once under the count, and Save is off. The hours are chosen on the one chip style, in a popover. */
export const HoursProblem: Story = {
  args: { defaultPerson: TECH },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Tech Two day starts/ }))
    await userEvent.click(await within(document.body).findByRole("radio", { name: "6:00 pm" }))
    await expect(await canvas.findByText("Tech Two: End must be after the start")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Save" })).toBeDisabled()
  },
}

/** An unsaved edit is listed in the save bar in words, and is not in the Changes log until Save. */
export const UnsavedLine: Story = {
  args: { defaultPerson: RYAN },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const field = await canvas.findByRole("spinbutton", { name: "Ryan Garner most repairs per day" })
    await userEvent.clear(field)
    await userEvent.type(field, "5{Enter}")
    await expect(await canvas.findByText(/^Ryan Garner most repairs per day from \d+ to 5$/)).toBeInTheDocument()
  },
}

/** The log words the API's raw window keys ("Fall blowout first bookable day from Oct 5 to Oct 1"). */
export const WindowLines: Story = {
  args: {
    data: {
      ...data,
      settingsChanges: [
        { id: "w1", at: "2026-11-10T16:00:00Z", who: "Hannah", field: "windows.blowout.opensOn", from: "2027-10-05", to: "2027-10-01" },
        { id: "w2", at: "2026-11-10T16:00:01Z", who: "Hannah", field: "windows.blowout.closesOn", from: "2027-11-15", to: "2027-11-01" },
      ],
    },
  },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

/** Texts are paused: the banner sits above the message list. */
export const MessagesPaused: Story = {
  args: { defaultTab: "messages", data: { ...data, textsPaused: true } },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status")).toHaveTextContent("Texts are paused until the number is registered with the carriers (Twilio error 30034). Every text goes by email instead.")
  },
}

// Nothing set up yet: no people, no catalogue, no keys, no changes.
const nothingSet: AdminData = { ...data, settings: EMPTY_SETTINGS, settingsChanges: [], services: [] }

/** A new account: the People entry with nobody in it, each list showing its own empty block. */
export const Empty: Story = {
  args: { data: nothingSet },
  globals: { viewport: { value: "laptop", isRotated: false } },
}

export const EmptyServices: Story = {
  args: { data: nothingSet, defaultTab: "services" },
  globals: { viewport: { value: "laptop", isRotated: false } },
}
