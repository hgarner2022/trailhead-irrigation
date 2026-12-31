import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ComponentProps } from "react"
import { expect, screen, waitFor, within } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import { NewJob, type NewJobInitial } from "./NewJob"
import { EMPTY_PERSON, type CustomerChoice } from "./CustomerPicker"
import { RecordHost } from "./RecordHost"
import { VISITS_TODAY, visitsData } from "./visits-fixture"

// New job at 12:56 pm Mountain on Thursday, November 12, 2026. Empty is how the sheet opens from the Visits header: a customer and
// "What are we doing?" with nothing chosen. Repair is a service chosen (its description and $145 under the select, then the day);
// SeasonPass is the pass chosen (zones, a date box per visit, pays by, terms); FilledIn is a sale typed through, Maya as a new
// customer, ten zones with the July inspection, her spring day picked, paying by card link, the terms read. The catalog's actions
// only log.

const maya: CustomerChoice = { chosen: undefined, isNew: true, query: "", email: "", person: { ...EMPTY_PERSON, firstName: "Maya", lastName: "Ortiz", address: "12 Elm St", town: "Erie", phone: "(303) 555-0142", email: "maya@gmail.com" } }
const filled: NewJobInitial = {
  choice: "season-pass",
  customer: maya,
  pass: { zones: 10, inspection: true, days: { "turn-on": "2027-05-04" }, paysBy: "card-link", termsAccepted: true },
}

const meta = {
  title: "Screens/NewJob",
  component: NewJob,
  parameters: { layout: "fullscreen" },
  args: { data: visitsData, today: VISITS_TODAY, open: true, onOpenChange: () => undefined },
  render: (args) => (
    <AdminShell current="schedule" user={{ initials: "HG", name: "Hannah" }}>
      <RecordHost data={visitsData} today={VISITS_TODAY}>
        <NewJob {...args} />
      </RecordHost>
    </AdminShell>
  ),
} satisfies Meta<typeof NewJob>
export default meta
type Story = StoryObj<typeof meta>

const wide = { viewport: { value: "wide", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

/** As it opens: find a customer, nothing chosen under "What are we doing?", no button yet. */
export const Empty: Story = {
  globals: wide,
  play: async () => {
    await expect(await screen.findByLabelText("What are we doing?")).toBeInTheDocument()
    await expect(screen.queryByRole("button", { name: "Add job" })).not.toBeInTheDocument()
    await expect(screen.queryByRole("button", { name: "Sell pass" })).not.toBeInTheDocument()
  },
}

/** Repair for Dana: what the visit includes and $145 an hour under the select, the day, Add job. */
export const Repair: Story = {
  args: { customerId: "c-dana", initial: { choice: "repair" } },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText("$145 an hour")).toBeInTheDocument()
    await expect(await screen.findByRole("button", { name: "Add job" })).toBeEnabled()
  },
}
export const RepairPhone: Story = { args: { customerId: "c-dana", initial: { choice: "repair" } }, globals: phone }

/** One entry per service: the Spring turn-on with its zones box at 8 and "$145 up to 8 zones, then $10 a zone" under it; the zones pick the band. */
export const SpringTurnOn: Story = {
  args: { customerId: "c-dana", initial: { choice: "turn-on" } },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText("$145 up to 8 zones, then $10 a zone")).toBeInTheDocument()
    await expect(await screen.findByLabelText("Zones")).toHaveValue(8)
  },
}
export const SpringTurnOnPhone: Story = { args: { customerId: "c-dana", initial: { choice: "turn-on" } }, globals: phone }

/** The pass chosen: eight zones, no day yet on either visit, card on file, the terms box empty, Sell pass disabled. */
export const SeasonPass: Story = {
  args: { customerId: "c-dana", initial: { choice: "season-pass" } },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText("Spring turn-on $145 · Fall blowout $115 · invoiced after each visit")).toBeInTheDocument()
    await expect((await screen.findAllByText("Unscheduled")).length).toBe(2)
    await expect(await screen.findByRole("button", { name: "Sell pass" })).toBeDisabled()
  },
}
export const SeasonPassPhone: Story = { args: { customerId: "c-dana", initial: { choice: "season-pass" } }, globals: phone }

/** Typed through: a new customer with her email, ten zones with the July inspection (three prices, three day fields), one day picked, card link, terms read. */
export const SeasonPassFilledIn: Story = {
  args: { initial: filled },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText("Spring turn-on $165 · Mid-season inspection $165 · Fall blowout $135 · invoiced after each visit")).toBeInTheDocument()
    await expect(await screen.findByRole("button", { name: "Spring turn-on, Tuesday, May 4" })).toBeInTheDocument()
    await expect(await screen.findByRole("button", { name: "Sell pass" })).toBeEnabled()
  },
}
export const SeasonPassFilledInPhone: Story = { args: { initial: filled }, globals: phone }

const withCard = { ...visitsData, clients: visitsData.clients.map((c) => (c.id === "c-dana" ? { ...c, card: { brand: "visa", last4: "4242", expires: "2028-08" } } : c)) }

/** Dana already has a card: Pays by says "Visa ending 4242 is on file and is charged after each visit" and offers no choice, so "At each visit" is not there. */
export const SeasonPassCustomerWithCard: Story = {
  args: { data: withCard, customerId: "c-dana", initial: { choice: "season-pass" } },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText("Visa ending 4242 is on file and is charged after each visit")).toBeInTheDocument()
    await expect(screen.queryByText("At each visit, check, Venmo or cash")).not.toBeInTheDocument()
  },
}

const marked = { ...visitsData, clients: visitsData.clients.map((c) => (c.id === "c-dana" ? { ...c, doNotService: { reason: "Two unpaid invoices" } } : c)) }

/** Dana is marked Do not service: the warning sits under her in the sheet with the reason, and the job can still be added. */
export const CustomerMarkedDoNotService: Story = {
  name: "Customer marked Do not service",
  args: { data: marked, customerId: "c-dana", initial: { choice: "repair" } },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText("Marked Do not service: Two unpaid invoices. You can still add the job.")).toBeInTheDocument()
    await expect(screen.getByRole("button", { name: "Add job" })).toBeEnabled()
  },
}
export const CustomerMarkedDoNotServicePhone: Story = { name: "Customer marked Do not service, phone", args: { data: marked, customerId: "c-dana", initial: { choice: "repair" } }, globals: phone }

/** A customer with no email on file (Joe) and the pass chosen: the sheet asks for one before it can sell. */
export const PassForCustomerWithoutEmail: Story = {
  args: { customerId: "c-joe", initial: { choice: "season-pass" } },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText("Joe has no email on file. The confirmation goes by email.")).toBeInTheDocument()
  },
}

/** A priced service with quotes on: Add job leads, New quote is the outline beside it (it opens the New quote sheet; a job is made only when a quote is approved). */
export const RepairBothButtons: Story = {
  args: { customerId: "c-dana", initial: { choice: "repair" }, quotes: true },
  globals: wide,
  play: async () => {
    const add = await screen.findByRole("button", { name: "Add job" })
    await expect(add).toBeEnabled()
    await expect(await screen.findByRole("button", { name: "New quote" })).toBeEnabled()
    await expect(add.compareDocumentPosition(screen.getByRole("button", { name: "New quote" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  },
}
export const RepairBothButtonsPhone: Story = { args: { customerId: "c-dana", initial: { choice: "repair" }, quotes: true }, globals: phone }

/** A service with no catalogue price (Christmas lights): New quote is the only button and the line says it needs a price before it can be scheduled; the job is made when the quote is approved. */
export const LightsQuoteFirst: Story = {
  args: { customerId: "c-dana", initial: { choice: "lights" }, quotes: true },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText(/Needs a price before it can be scheduled\./)).toBeInTheDocument()
    await expect(await screen.findByRole("button", { name: "New quote" })).toBeEnabled()
    await expect(screen.queryByRole("button", { name: "Add job" })).toBeNull()
  },
}
export const LightsQuoteFirstPhone: Story = { args: { customerId: "c-dana", initial: { choice: "lights" }, quotes: true }, globals: phone }

// The live sheet's Find a time: `actions.times` answers like the server's `schedule.findTime` (the rows are made up; the length is the repair's own 60 minutes).
const foundRows = {
  estimated: true,
  openings: [
    { id: "r1", day: "2026-11-17", start: "09:00", end: "10:00", personId: "p1", personName: "Ryan Garner", addedMinutes: 0, score: 1, nextTo: "Next to another Erie visit." },
    { id: "r2", day: "2026-11-18", start: "13:30", end: "14:30", personId: "p2", personName: "Tech Two", addedMinutes: 12, score: 4 },
    { id: "r3", day: "2026-11-19", start: "10:00", end: "11:00", personId: "p1", personName: "Ryan Garner", addedMinutes: 18, score: 6 },
  ],
  forced: [{ id: "r4", day: "2026-11-17", start: "11:00", end: "12:00", personId: "p1", personName: "Ryan Garner", addedMinutes: 20, score: 8, conflict: "Ryan has Briggs St at 11:00 am." }],
}
const findActions = {
  times: {
    find: async () => ({ ok: true as const, data: foundRows }),
    day: async () => ({ ok: true as const, data: { estimated: true, openings: foundRows.openings.slice(0, 2), forced: [] } }),
    check: async () => ({ ok: true as const, data: { problems: [] } }),
  },
} as unknown as ComponentProps<typeof NewJob>["actions"]

/** Repair for Dana with Find a time on server-shaped data: ranked rows with what each adds to the driving, one Recommended and preselected, "Drive times are estimates.", and the plain Day field above for "I can only do Thursday". */
export const FindATimeRepair: Story = {
  args: { customerId: "c-dana", initial: { choice: "repair" }, actions: findActions },
  globals: wide,
  play: async () => {
    await expect(await screen.findByText("+12 min driving")).toBeInTheDocument()
    await expect(await screen.findByText("Drive times are estimates.")).toBeInTheDocument()
    await expect(document.querySelectorAll("[data-slot=opening][data-recommended]")).toHaveLength(1)
  },
}
export const FindATimeRepairPhone: Story = { args: { customerId: "c-dana", initial: { choice: "repair" }, actions: findActions }, globals: phone }

// Jev on (docs/JEV.md): a pretend Jev answers after the rows are drawn and chooses the second one.
const jevActions = {
  times: { ...findActions!.times!, find: async () => ({ ok: true as const, data: { ...foundRows, jev: true as const } }), jev: async () => ({ ...foundRows.openings[1]!, added: 12 }) },
} as unknown as ComponentProps<typeof NewJob>["actions"]

/** Jev's choice carries Recommended. The row that was picked when the list came stays picked, so what Add job would book never changes by itself. */
export const FindATimeJev: Story = {
  args: { customerId: "c-dana", initial: { choice: "repair" }, actions: jevActions },
  globals: wide,
  play: async () => {
    await waitFor(() => expect(document.querySelector("[data-slot=opening][data-recommended]")).toHaveTextContent("Tech Two"))
    await expect(document.querySelectorAll("[data-slot=opening][data-recommended]")).toHaveLength(1)
    await expect(document.querySelector("[data-slot=opening][aria-checked=true]")).toHaveTextContent("Next to another Erie visit.")
  },
}
export const FindATimeJevPhone: Story = { ...FindATimeJev, globals: phone }

// The live admin's New quote: the host's actions can make a quote (`actions.createQuote`, here answering a made-up quote), so the sheet offers New quote itself and, pressed, opens the reviewed New quote
// sheet with the customer and the service it had (a customer typed in is carried in memory, never in the address). Christmas lights has no catalogue price, so New quote is the only button.
const quoteActions = {
  createVisit: async () => ({ ok: true as const, data: { id: "v-new", jobId: "j-new" } }),
  createQuote: async () => ({ ok: true as const, data: { id: "q-new", number: "Q-2026-0010", customerId: "c-new" } }),
} as unknown as ComponentProps<typeof NewJob>["actions"]

/** Live: Christmas lights for a customer typed in; New quote opens the New quote sheet with Maya and the service already chosen. */
export const LiveNewQuote: Story = {
  args: { initial: { choice: "lights", customer: maya }, actions: quoteActions },
  globals: wide,
  play: async () => {
    await expect(screen.queryByRole("button", { name: "Add job" })).toBeNull()
    ;(await screen.findByRole("button", { name: "New quote" })).click()
    const sheet = await screen.findByRole("dialog", { name: "New quote" })
    await expect(within(sheet).getByDisplayValue("Maya")).toBeInTheDocument()
  },
}
export const LiveNewQuotePhone: Story = { ...LiveNewQuote, globals: phone }
