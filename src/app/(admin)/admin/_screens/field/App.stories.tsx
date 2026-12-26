import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { NOW, RYAN_STOPS, STOPS, TODAY, addPhoto, photo } from "./field-fixture"
import { FieldApp } from "./FieldApp"

// The app's other doors and sheets (Storybook only; nothing is sent): quick create, Book a job, Send a quote, Ryan's Schedule with the people picker (Hannah, Dec 1 2026: the only difference between a tech and Ryan is which schedule they
// see), Customers, More, the Jobs phone list and the Inbox. The walkthrough story in Admin / Tech view / Walkthrough walks a visit; these open each surface directly.

const meta = {
  title: "Admin/Tech view/App",
  component: FieldApp,
  args: { stops: STOPS, day: TODAY, now: minutesAt(NOW), photos: [photo(1)], addPhoto },
} satisfies Meta<typeof FieldApp>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const body = (el: HTMLElement) => within(el.ownerDocument.body)

/** "+" in the header opens three rows: Book a job, Send a quote, New customer. */
export const QuickCreate: Story = {
  ...phone,
  args: { startSheet: "menu" },
  play: async ({ canvasElement }) => {
    const b = body(canvasElement)
    for (const name of ["New job", "New quote", "New customer"]) await expect(await b.findByRole("button", { name })).toBeInTheDocument()
  },
}

/** Book a job: the office's New job at phone size (the real catalogue, zones, the day and time or no day, Season Pass, quote first), pinned Add job. */
export const BookAJob: Story = {
  ...phone,
  args: { startSheet: "book", startCustomer: "andrea" },
  play: async ({ canvasElement }) => {
    const b = body(canvasElement)
    await expect(await b.findByRole("heading", { name: "New job" })).toBeInTheDocument()
    // the services are rows with their prices; the pinned primary names the customer
    await userEvent.click(await b.findByRole("radio", { name: /blowout/i }))
    await expect(await b.findByRole("button", { name: /^Book and text Andrea$/ })).toBeEnabled()
    await expect(b.getByRole("button", { name: "Other days" })).toBeInTheDocument()
  },
}

/** "+" > Send a quote opens the office's New quote sheet (see Quote in the field). */
export const SendAQuote: Story = {
  ...phone,
  args: { startSheet: "quote" },
  play: async ({ canvasElement }) => {
    const b = body(canvasElement)
    await expect(await b.findByRole("heading", { name: "New quote" })).toBeInTheDocument()
  },
}

/** Ryan's Schedule: ONE People button (the admin's PeopleMenu: Me and Everyone shortcuts, a checkbox list); Everyone shows Aaron Lee's days. A tech's Schedule has no control. */
export const RyanSchedule: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "tab", tab: "schedule" } },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: /People/ }))
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole("button", { name: "Everyone" }))
    await userEvent.click(body.getByRole("button", { name: "Done" }))
    await expect(await canvas.findByText("418 Aspen Ct")).toBeInTheDocument()
  },
}
export const TechSchedule: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "schedule" } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: /People/ })).toBeNull()
  },
}

/** A tech's Customers: only the customers tied to their own visits (docs/ROLES.md); a row opens that customer's page. ONE search box and ONE Filter button; no Columns, no Export. */
export const Customers: Story = {
  ...phone,
  args: { start: { at: "office", route: { screen: "customers" } } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Christopher Bishop")).toBeInTheDocument()
    await expect(canvas.queryByText("Marcus Bell")).toBeNull()
    await expect(canvas.getByRole("button", { name: /^Filter/ })).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: /Columns/ })).toBeNull()
    await userEvent.click(canvas.getByText("Christopher Bishop"))
    await expect(await canvas.findByRole("button", { name: /^Customers$/ })).toBeInTheDocument()
  },
}
/** An admin's Customers is everyone. */
export const CustomersForAnAdmin: Story = { ...phone, args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route: { screen: "customers" } } }, play: async ({ canvas }) => expect(await canvas.findByText("Marcus Bell")).toBeInTheDocument() }

/** Jobs is the office's own Jobs list inside the one shell. A tech's holds the jobs of their own visits, and a row opens the visit; the filters are ONE Filter button and its sheet (Status, Who, Billing, Job). */
export const JobsPhoneList: Story = {
  ...phone,
  args: { start: { at: "office", route: { screen: "jobs" } } },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Jobs" })).toBeInTheDocument()
    await expect(canvas.queryByText("Andrea Dalton")).toBeNull()
    await expect(canvas.queryByRole("button", { name: /Export/ })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Filter" }))
    const b = body(canvasElement)
    for (const name of ["Status", "Who", "Billing", "Job"]) await expect(await b.findByRole("group", { name })).toBeInTheDocument()
    await userEvent.click(b.getByRole("checkbox", { name: "Complete" }))
    await userEvent.click(b.getByRole("button", { name: "Done" }))
    await expect(canvas.getByRole("button", { name: "Filter, 1 on" })).toBeInTheDocument()
    await userEvent.click(await canvas.findByText("Amy Dawson"))
    await expect(await canvas.findByRole("heading", { level: 1, name: "100 Briggs St" })).toBeInTheDocument()
  },
}
/** An admin's Jobs is every job; a row opens THAT job's page with its crumb back, and no prototype strip ("Flow 1. Schedule ...") is drawn inside the field app. */
export const JobsForAnAdmin: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route: { screen: "jobs" } } },
  play: async ({ canvas }) => {
    await userEvent.click((await canvas.findAllByText("Sprinkler repair"))[0]!)
    await expect(await canvas.findByRole("button", { name: /^Jobs$/ })).toBeInTheDocument()
    await expect(canvas.queryByRole("navigation", { name: "Flow" })).toBeNull()
    await expect(canvas.queryByText(/Prototype only/)).toBeNull()
  },
}

const searchTab = { at: "tab", tab: "search" } as const
/** Search for a tech: the customers and jobs tied to their own visits. Marcus Bell is not theirs, so nothing is found. */
export const SearchForATech: Story = {
  ...phone,
  args: { start: searchTab, startSearch: "marcus" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Nothing found. Check the spelling or try the street.")).toBeInTheDocument()
    await expect(canvas.queryByText("Marcus Bell")).toBeNull()
  },
}
export const SearchFindsMine: Story = {
  ...phone,
  args: { start: searchTab, startSearch: "coal creek" },
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText("Christopher Bishop")).length).toBeGreaterThan(0)
  },
}
/** An admin searches everyone. */
export const SearchForAnAdmin: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: searchTab, startSearch: "marcus" },
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText("Marcus Bell")).length).toBeGreaterThan(0)
  },
}

/** The bar is the same four places for both roles, in Jobber's order: Home, Schedule, Search, Messages (with its count). A tech's Home has More at the left and the Activity bell at the right; "+" is the round button at the bottom right. */
export const BarForATech: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "home" } },
  play: async ({ canvas }) => {
    const bar = within(canvas.getByRole("navigation", { name: "Main" }))
    await expect(bar.getAllByRole("button").map((a) => a.textContent?.replace(/\d+ waiting\d+/, ""))).toEqual(["Home", "Schedule", "Search", "Messages"])
    await expect(canvas.getByRole("button", { name: "Create" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "More" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /^Activity/ })).toBeInTheDocument()
  },
}
export const BarForAnAdmin: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS },
  play: async ({ canvas }) => {
    const bar = within(canvas.getByRole("navigation", { name: "Main" }))
    await expect(bar.getAllByRole("button").map((a) => a.textContent?.replace(/\d+ waiting\d+/, ""))).toEqual(["Home", "Schedule", "Search", "Messages"])
    await expect(canvas.queryByRole("button", { name: "Jobs" })).toBeNull()
  },
}
/** More (Home's top left) holds who is signed in, Notifications and Sign out; the lists are Search's chips, Reports and Settings are the desktop admin's. */
export const MoreForAnAdmin: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More" }))
    const b = body(canvasElement)
    for (const name of ["Notifications", "Sign out"]) await expect(await b.findByRole("button", { name: new RegExp(name) })).toBeInTheDocument()
    await expect(within(b.getByRole("dialog")).getByText("Ryan Garner")).toBeInTheDocument()
    for (const name of [/Reports/, /Settings/, /Customers/, /Quotes/]) await expect(b.queryByRole("button", { name })).toBeNull()
  },
}
/** The Search tab: the box, the customers seen most recently and a chip for each list; an admin has all five, a tech Customers and Jobs. */
export const SearchPlace: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: searchTab },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Search" })).toBeInTheDocument()
    await expect(canvas.getByRole("searchbox", { name: "Search" })).toBeInTheDocument()
    const chips = within(canvas.getByRole("group", { name: "Lists" }))
    await expect(chips.getAllByRole("button").map((c) => c.textContent)).toEqual(["Customers", "Requests", "Quotes", "Jobs", "Invoices"])
    await expect(canvas.getByRole("heading", { name: "Recent" })).toBeInTheDocument()
  },
}
/** A chip leads to its list. */
export const SearchChipOpensAList: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: searchTab },
  play: async ({ canvas }) => {
    await userEvent.click(within(await canvas.findByRole("group", { name: "Lists" })).getByRole("button", { name: "Quotes" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Quotes" })).toBeInTheDocument()
  },
}
export const SearchChipsForATech: Story = {
  ...phone,
  args: { start: searchTab },
  play: async ({ canvas }) => {
    const chips = within(await canvas.findByRole("group", { name: "Lists" }))
    await expect(chips.getAllByRole("button").map((c) => c.textContent)).toEqual(["Customers", "Jobs"])
  },
}
/** ONE Schedule: it opens on today; the day strip goes to another day or the Week, and Today snaps back. Ryan has ONE people control (no "X's day" mode). */
export const OneSchedule: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "tab", tab: "day" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
    await expect(canvas.getByText("Next visit")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /People/ })).toBeInTheDocument()
    await expect(canvas.queryByText("Back to my day")).toBeNull()
    const strip = () => within(canvas.getByRole("group", { name: "Day" }))
    await userEvent.click(strip().getByRole("button", { name: "Fri 13" }))
    await expect(await canvas.findByText("105 Weld County Rd 5")).toBeInTheDocument()
    await expect(canvas.queryByText("Next visit")).toBeNull()
    await userEvent.click(strip().getByRole("button", { name: "Week" }))
    await expect(await canvas.findByText("736 Briggs St")).toBeInTheDocument()
    await userEvent.click(within(canvas.getByRole("group", { name: "Day" })).getByRole("button", { name: "Today" }))
    await expect(await canvas.findByText("Next visit")).toBeInTheDocument()
  },
}

/** Messages (Jobber's two-way message centre): one row per customer conversation, newest first, a red dot where the customer wrote last; a tech reads their own customers' only and the tab counts only their dots. A row opens the thread, and the reply box is already there. */
export const Messages: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "messages" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Messages" })).toBeInTheDocument()
    // Nick's reply is the one conversation of Aaron's customers that waits: one red dot, one on the tab
    await expect(within(canvas.getByRole("navigation", { name: "Main" })).getByRole("button", { name: /Messages/ })).toHaveTextContent("1 waiting")
    await expect(canvas.getByRole("searchbox", { name: "Search by name or street" })).toBeInTheDocument()
    const list = within(canvas.getByRole("list", { name: "Conversations" }))
    await expect(list.getAllByRole("button").filter((r) => r.querySelector("[data-slot=unread-dot]"))).toHaveLength(1)
    await expect(list.getByRole("button", { name: /Paul Anderson/ })).toHaveTextContent("Not delivered: Filtered by the carrier")
    await expect(canvas.queryByText(/Reyes/)).toBeNull()
    await userEvent.click(canvas.getByText(/^Nick Larson/))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Nick Larson" })).toBeInTheDocument()
    // opening it read it: the tab lowers, and the reply box is the thread's own, never a dialog
    await expect(within(canvas.getByRole("navigation", { name: "Main" })).getByRole("button", { name: /Messages/ })).not.toHaveTextContent("waiting")
    await expect(canvas.queryByRole("button", { name: "Send a message" })).toBeNull()
    await userEvent.type(canvas.getByRole("textbox", { name: "Text to Nick" }), "Running ten minutes late.")
    await userEvent.click(canvas.getByRole("button", { name: "Send the text" }))
    await expect(await canvas.findByText("Hey, this is Aaron with Trailhead Lawn & Irrigation. Running ten minutes late.")).toBeInTheDocument()
  },
}
/** Text on a customer's page opens that customer's conversation with the reply box focused; the office's message dialog is never drawn in the app. */
export const TextFromACustomer: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route: { screen: "customer", id: "andrea" } } },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Text Andrea" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Andrea Dalton" })).toBeInTheDocument()
    await expect(canvas.getByRole("textbox", { name: "Text to Andrea" })).toHaveFocus()
    await expect(canvasElement.ownerDocument.querySelector("[data-slot=message-dialog]")).toBeNull()
    await expect(canvas.getByText("Thank you, it is working great now.")).toBeInTheDocument()
  },
}
/** An admin reads everyone's conversations. */
export const MessagesForAnAdmin: Story = { ...phone, args: { role: "admin", stops: RYAN_STOPS, start: { at: "tab", tab: "messages" } }, play: async ({ canvas }) => expect((await canvas.findAllByText(/Dawson|Garcia|Amy|Bryan/)).length).toBeGreaterThan(0) }
/** A thread: texts both ways as bubbles, who sent each of ours with the time and how it went, a button under a message about a visit that opens it. */
export const MessageThread: Story = {
  ...phone,
  args: { start: { at: "thread", id: "c1" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/Hey, this is Aaron with Trailhead Lawn & Irrigation. I'm on the way to 100 Briggs St/)).toBeInTheDocument()
    await expect(canvas.getByText(/Aaron · 7:45 am · Delivered/)).toBeInTheDocument()
    await userEvent.click(canvas.getAllByRole("button", { name: "Open visit" }).at(-1)!)
    await expect(await canvas.findByRole("heading", { level: 1, name: "100 Briggs St" })).toBeInTheDocument()
  },
}

/** Needs action is a section on Home (Jobber's To do): one line per kind with its count; a line opens the list filtered to it, with a crumb back to Home. A tech reads the rows about his own visits, and a row opens that visit in place. */
export const NeedsActionOnMyDay: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "home" } },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /Visits/ }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Needs action" })).toBeInTheDocument()
    const card = within(await canvas.findByRole("region", { name: "Visits" }))
    await expect(card.getByText("Nick's repair on Nov 11 is late")).toBeInTheDocument()
    await expect(card.queryByText(/Marcus Bell/)).toBeNull()
    await userEvent.click(card.getByText("Nick's repair on Nov 11 is late"))
    await expect(await canvas.findByRole("heading", { level: 1, name: "153 Weld County Rd 5" })).toBeInTheDocument()
  },
}
export const MyDayForATech: Story = {
  ...phone,
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
    await expect(canvas.getByText(/1 of 5 complete/)).toBeInTheDocument()
    await expect(canvasElement.querySelector('[data-slot="field-day-money"]')).toBeNull()
  },
}
/** An admin reads every row. */
export const NeedsActionForAnAdmin: Story = { ...phone, args: { role: "admin", stops: RYAN_STOPS, start: { at: "needs" } }, play: async ({ canvas }) => expect(await within(await canvas.findByRole("region", { name: "Money" })).findByText(/didn't go through/)).toBeInTheDocument() }

/** Round 5 (Dec 4 2026): each Needs action button on the Inbox list does something. */
const needsPress = async (canvas: ReturnType<typeof within>, label: string) => userEvent.click((await canvas.findAllByRole("button", { name: new RegExp(`^${label}: `) }))[0]!)
export const NeedsActionMarkComplete: Story = { ...phone, tags: ["!dev", "!autodocs"], args: { role: "admin", stops: RYAN_STOPS, start: { at: "needs" } }, play: async ({ canvas }) => { await needsPress(canvas, "Mark complete"); await expect((await canvas.findAllByText(/How is this paid\?/))[0]).toBeInTheDocument() } }
export const NeedsActionOpenVisit: Story = { ...phone, tags: ["!dev", "!autodocs"], args: { role: "admin", stops: RYAN_STOPS, start: { at: "needs" } }, play: async ({ canvas }) => { await needsPress(canvas, "Open visit"); await expect(await canvas.findByRole("heading", { level: 1, name: "312 Cherry Ave" })).toBeInTheDocument() } }
export const NeedsActionOpenCustomer: Story = { ...phone, tags: ["!dev", "!autodocs"], args: { role: "admin", stops: RYAN_STOPS, start: { at: "needs" } }, play: async ({ canvas }) => { await needsPress(canvas, "Open customer"); await expect(await canvas.findByRole("heading", { name: "Christopher Bishop" })).toBeInTheDocument() } }
export const NeedsActionSendCardLink: Story = { ...phone, tags: ["!dev", "!autodocs"], args: { role: "admin", stops: RYAN_STOPS, start: { at: "needs" } }, play: async ({ canvas, canvasElement }) => { await needsPress(canvas, "Send card link"); await expect(await body(canvasElement).findByRole("dialog", { name: "Send the card link" })).toBeInTheDocument() } }

/** Not complete, then Later: the visit leaves My day and waits first on the Schedule's Unscheduled list with its reason. */
export const NotDoneLater: Story = {
  ...phone,
  args: { start: { at: "visit", id: "f2" } },
  play: async ({ canvas, canvasElement }) => {
    const b = body(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: "Not complete" }))
    await userEvent.click(await b.findByRole("radio", { name: /Could not get in/ }))
    await userEvent.click(await b.findByRole("button", { name: "Later" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
    await expect(canvas.queryByText("206 Coal Creek Dr")).toBeNull()
    await userEvent.click(within(canvas.getByRole("group", { name: "Day" })).getByRole("button", { name: "Week" }))
    await expect(await canvas.findByRole("heading", { name: "Unscheduled" })).toBeInTheDocument()
    await expect(canvas.getByText("Not complete, Could not get in")).toBeInTheDocument()
    await expect(canvas.getByText("206 Coal Creek Dr")).toBeInTheDocument()
  },
}

/** A Customers row opens THAT customer's own page (the walkthrough's world, by id), not a fixed one. */
export const OpenCustomer: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route: { screen: "customers" } } },
  play: async ({ canvas }) => {
    await userEvent.click((await canvas.findAllByText("Marcus Bell"))[0]!)
    await expect(await canvas.findByRole("button", { name: /^Customers$/ })).toBeInTheDocument()
    await expect((await canvas.findAllByText(/Marcus Bell/)).length).toBeGreaterThan(0)
  },
}

/** More > Quotes and a quote row open that quote's own page. */
export const OpenQuote: Story = {
  ...phone,
  args: { quoteCustomerIds: ["other-dana-cho"], start: { at: "office", route: { screen: "quotes" } } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Quotes" })).toBeInTheDocument()
    await userEvent.click((await canvas.findAllByText(/Q-2026-/))[0]!)
    await expect(await canvas.findByRole("button", { name: /^Quotes$/ })).toBeInTheDocument()
  },
}

/** The office's record pages on a phone: the footer is one row (the primary and a More icon), the facts band is compact, and there is ONE back link (the page's own crumb to its list). */
export const OpenJob: Story = { ...phone, args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route: { screen: "job", id: "g-ana" } } }, play: async ({ canvas }) => expect(await canvas.findByRole("button", { name: /^Jobs$/ })).toBeInTheDocument() }
export const OpenRequest: Story = { ...phone, args: { start: { at: "office", route: { screen: "request", id: "rq-rosa" } } }, play: async ({ canvas }) => expect(await canvas.findByRole("button", { name: /^Requests$/ })).toBeInTheDocument() }
export const OpenInvoice: Story = { ...phone, args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route: { screen: "invoice", id: "inv-42" } } }, play: async ({ canvas }) => expect(await canvas.findByRole("button", { name: /^Invoices$/ })).toBeInTheDocument() }

/** Ryan reassigns: Move offers the person first, Me at the top, then the day; a tech has no person row. */
export const ReassignForAnAdmin: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "visit", id: "f2" } },
  play: async ({ canvas, canvasElement }) => {
    const b = body(canvasElement)
    await userEvent.click((await canvas.findAllByRole("button", { name: "More" }))[0]!)
    await userEvent.click(await b.findByRole("menuitem", { name: "Move" }))
    const who = within(await b.findByRole("radiogroup", { name: "Who" }))
    await expect(who.getAllByRole("radio")[0]!).toHaveTextContent("Me, Ryan Garner")
    await userEvent.click(who.getByRole("radio", { name: /Me, Ryan Garner/ }))
    await userEvent.click(b.getByRole("button", { name: "Move and text the customer" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
  },
}

/** Unscheduled has Place on the phone: a visit waiting for a day is placed from its row. */
export const PlaceFromUnscheduled: Story = {
  ...phone,
  args: { start: { at: "visit", id: "f2" } },
  play: async ({ canvas, canvasElement }) => {
    const b = body(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: "Not complete" }))
    await userEvent.click(await b.findByRole("radio", { name: /Could not get in/ }))
    await userEvent.click(await b.findByRole("button", { name: "Later" }))
    await userEvent.click(within(await canvas.findByRole("group", { name: "Day" })).getByRole("button", { name: "Week" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Place Christopher" }))
    await userEvent.click(await b.findByRole("button", { name: "Move and text the customer" }))
    await expect(canvas.queryByText("Not complete, Could not get in")).toBeNull()
  },
}

/** Search puts the person first with Call right under, then their open stop, then the documents. */
export const SearchPeopleFirst: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: searchTab, startSearch: "bishop" },
  play: async ({ canvasElement }) => {
    const b = body(canvasElement)
    await expect(await b.findByRole("option", { name: "Call Christopher" })).toBeInTheDocument()
    const rows = b.getAllByRole("option").map((o) => o.textContent)
    await expect(rows[0]).toContain("Christopher Bishop")
    await expect(rows.findIndex((t) => t?.startsWith("206 Coal Creek Dr") && t.includes("Today"))).toBeGreaterThan(1)
  },
}

/** No signal: On my way says it is waiting to send, never sent. The line at the bottom says "Will text Christopher when there is signal", the chip reads "On my way, waiting to send", and the banner count goes up by one. */
export const OfflineOnMyWay: Story = {
  ...phone,
  args: { offline: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("No signal. 2 waiting to send.")
    await userEvent.click(canvas.getByRole("button", { name: "On my way" }))
    await expect(await body(canvasElement).findByText(/Texting Christopher\./)).toBeInTheDocument()
    await expect(body(canvasElement).queryByText(/Texted Christopher/)).toBeNull()
    await expect(await canvas.findByText("Active")).toBeInTheDocument()
    await expect(canvas.queryByText("On my way sent")).toBeNull()
    await expect(canvas.getByRole("status")).toHaveTextContent("No signal. 3 waiting to send.")
  },
}

/** Ryan's people control says whose schedule: Everyone adds Aaron's stops, the late one marked Late. With nobody else (a tech) there is no control. */
export const TeamLine: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "tab", tab: "day" } },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: /People/ }))
    await userEvent.click(await body(canvasElement).findByRole("button", { name: "Everyone" }))
    await expect(canvas.queryByText("Back to my day")).toBeNull()
    await expect((await canvas.findAllByText("365 Pine St")).length).toBe(1)
    await expect((await canvas.findAllByText("792 Cherry Ave")).length).toBe(1)
  },
}
export const NoTeamForATech: Story = { ...phone, play: async ({ canvas }) => expect(canvas.queryByRole("button", { name: /People/ })).toBeNull() }

// Long office pages on a phone fold (`OfficeFold`): each titled card is one row with only its heading and a count, opening in place; the header's own button (Check delivery) is inside the open card, never in the row's name.
const foldCheck = (route: { screen: "customer" | "job" | "invoice"; id: string }): Story => ({
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route } },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("article")).toBeInTheDocument()
    const rows = Array.from(canvasElement.querySelectorAll<HTMLButtonElement>("[data-fold-btn]"))
    await expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) {
      await expect(r.getAttribute("aria-expanded")).toBe("false")
      await expect(r.textContent ?? "").not.toMatch(/MessagesCheck|Check delivery|Edit|Add /)
    }
    await userEvent.click(rows[0]!)
    await expect(rows[0]!.getAttribute("aria-expanded")).toBe("true")
    await expect((rows[0]!.nextElementSibling as HTMLElement).hidden).toBe(false)
  },
})
export const FoldCustomer: Story = foldCheck({ screen: "customer", id: "marcus" })
export const FoldJob: Story = foldCheck({ screen: "job", id: "job-r3" })
export const FoldInvoice: Story = foldCheck({ screen: "invoice", id: "inv-42" })

// Every customer page in the app has Call, Text and Directions right under its title (a route opened directly included, where the page mounts after the strip).
const stripCheck = (id: string): Story => ({
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route: { screen: "customer", id } } },
  play: async ({ canvas, canvasElement }) => {
    const strip = await waitFor(() => {
      const el = canvasElement.querySelector('[data-slot="field-customer-strip"]')
      if (!el) throw new Error("no strip")
      return el as HTMLElement
    })
    const h1 = await canvas.findByRole("heading", { level: 1 })
    await expect(h1.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await expect(within(strip).getByRole("button", { name: /Directions/ })).toBeInTheDocument()
  },
})
export const StripMarcus: Story = stripCheck("marcus")
export const StripAndrea: Story = stripCheck("andrea")

/** Ryan's Home (Jobber's Home, Dec 3 2026): the whole business in one card (visits, money, "1 of 10 complete", "1 late"), "Next visit" with Ryan's name and On my way on the card, People (Ryan first), one Needs action line per section. */
export const Home: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Good morning, Ryan" })).toBeInTheDocument()
    await expect(canvas.getByText("Unpaid")).toBeInTheDocument()
    await expect(canvas.getByText(/^10 visits/)).toBeInTheDocument()
    await expect(canvas.getByText("3 of 10 complete")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "On my way" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "People" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "Needs action" })).toBeInTheDocument()
    // the next visit is second: after the top card, before People
    const next = canvas.getByText("Next visit · Ryan Garner")
    await expect(canvas.getByLabelText("Today").compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await expect(next.compareDocumentPosition(canvas.getByRole("heading", { name: "People" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  },
}

/** Selling at the door: the stop has New job and New quote, prefilled with this customer (no customer step); both are offered again on Paid. */
export const SellAtTheDoor: Story = {
  ...phone,
  args: { start: { at: "visit", id: "f2" } },
  play: async ({ canvas, canvasElement }) => {
    const b = body(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: "New job" }))
    await userEvent.click(await b.findByRole("radio", { name: /Fall blowout/i }))
    await expect(await b.findByRole("button", { name: /^Book and text Christopher$/ })).toBeInTheDocument()
  },
}
export const SellAtTheDoorQuote: Story = {
  ...phone,
  args: { start: { at: "visit", id: "f2" } },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "New quote" }))
    await expect(await body(canvasElement).findByRole("heading", { name: "New quote" })).toBeInTheDocument()
  },
}

/** Needs action narrows by kind with single-choice chips that carry counts; Money is Ryan's alone. */
export const NeedsActionChips: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "needs" } },
  play: async ({ canvas }) => {
    const chips = within(await canvas.findByRole("group", { name: "Needs action" }))
    await expect(chips.getByRole("button", { name: /^All/ })).toHaveAttribute("aria-pressed", "true")
    await userEvent.click(chips.getByRole("button", { name: /^Money/ }))
    await expect(canvas.queryByRole("region", { name: "Visits" })).toBeNull()
    await expect(canvas.getByRole("region", { name: "Money" })).toBeInTheDocument()
  },
}

/** The office's lists on a phone, inside the app: each is a chip on the Search tab. */
const officeList = (screen: "jobs" | "quotes" | "invoices" | "requests" | "customers", heading: string): Story => ({
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "office", route: { screen } } },
  play: async ({ canvas }) => expect(await canvas.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument(),
})
export const OfficeJobs: Story = officeList("jobs", "Jobs")
export const OfficeQuotes: Story = officeList("quotes", "Quotes")
export const OfficeInvoices: Story = officeList("invoices", "Invoices")
/** Requests are NOT IN THE DATABASE YET: this list is the office prototype's own data. */
export const OfficeRequests: Story = officeList("requests", "Requests")
export const OfficeCustomers: Story = officeList("customers", "Customers")

/** Activity (the bell on Home): the office's own events in the office's own words, newest first, grouped Today and Earlier; Ryan reads everyone's, and a row opens its record. */
export const ActivityForAnAdmin: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "activity" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Activity" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "Today" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "Tuesday, November 10" })).toBeInTheDocument()
    await expect(canvas.getByText("Ryan: Fall blowout marked complete, paid by Venmo")).toBeInTheDocument()
    await expect(canvas.getByText("Aaron: Fall blowout marked complete, paid by Venmo")).toBeInTheDocument()
    // one payment is one row: the done line carries how it was paid, and no second "$95 paid" row follows it
    await expect(canvas.queryByText(/\$95 paid by Venmo/)).toBeNull()
  },
}
export const ActivityRowOpensItsVisit: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "activity" } },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByText("Ryan: Repair scheduled for Nov 12"))
    await expect(await canvas.findByRole("heading", { level: 1, name: "792 Cherry Ave" })).toBeInTheDocument()
  },
}
/** A tech reads only the events on his own visits, with the office's tech rule: no payment events, no one else's visit. */
export const ActivityForATech: Story = {
  ...phone,
  args: { start: { at: "activity" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Aaron: Fall blowout marked complete, paid by Venmo")).toBeInTheDocument()
    await expect(canvas.queryByText(/paid by Venmo, Fall blowout/)).toBeNull()
    await expect(canvas.queryByText(/Ryan: Fall blowout marked complete/)).toBeNull()
    await expect(canvas.queryByText(/\$95/)).toBeNull()
  },
}
/** The bell on Home carries its count and opens Activity; "‹ Home" comes back. */
export const ActivityFromHome: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "home" } },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Activity, \d+ new$/ }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Activity" })).toBeInTheDocument()
    await userEvent.click(canvas.getAllByRole("button", { name: /Home/ })[0]!)
    await expect(await canvas.findByRole("button", { name: /^Activity/ })).toBeInTheDocument()
  },
}
/** The round "+" on every root screen; it is not drawn on the stop (the stop keeps its own bar). */
export const CreateButton: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "schedule" } },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Create" }))
    for (const name of ["New job", "New quote", "New customer"]) await expect(await body(canvasElement).findByRole("button", { name })).toBeInTheDocument()
  },
}
export const NoCreateOnTheStop: Story = { ...phone, args: { start: { at: "visit", id: "f2" } }, play: async ({ canvas }) => { await expect(await canvas.findByRole("button", { name: "Mark complete" })).toBeInTheDocument(); await expect(canvas.queryByRole("button", { name: "Create" })).toBeNull() } }
export const MessagesForATech: Story = { ...phone, args: { start: { at: "tab", tab: "messages" } }, play: async ({ canvas }) => expect(await canvas.findByRole("heading", { level: 1, name: "Messages" })).toBeInTheDocument() }
export const NeedsActionForATech: Story = { ...phone, args: { start: { at: "needs" } }, play: async ({ canvas }) => expect(await canvas.findByRole("heading", { level: 1, name: "Needs action" })).toBeInTheDocument() }
