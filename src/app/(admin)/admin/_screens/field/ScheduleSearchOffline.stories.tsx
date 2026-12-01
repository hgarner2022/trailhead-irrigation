import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { FINISHED, LATE_NOW, NOW, PAST_WINDOW, STOPS, TODAY, addPhoto, photo } from "./field-fixture"
import { FieldApp } from "./FieldApp"
import { FieldSchedule } from "./FieldSchedule"
import { fieldStore, fieldWorld, jobOfStop } from "./field-schedule-world"
import { PEOPLE } from "./field-app-fixture"

// The field app's Schedule, Search, Needs action and offline states (Dec 1 2026, parity matrix S1 to S5, V7, N1 to N3, O1 to O3; Storybook only, nothing is sent). The Schedule is the office phone Schedule itself over
// this person's own visits; Search is the office's Cmd+K behind the header's magnifier; Needs action is the office Home's list on My day (it is the inbox: no bell); and with no signal only a note, a photo and Mark done wait on the phone.

const meta = {
  title: "Admin/Tech view/Schedule, search, offline",
  component: FieldApp,
  args: { stops: STOPS, day: TODAY, now: minutesAt(NOW), photos: [photo(1)], addPhoto },
} satisfies Meta<typeof FieldApp>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const body = (el: HTMLElement) => within(el.ownerDocument.body)
const schedule = { at: "tab", tab: "schedule" } as const

/** A tech's Schedule: the office's Day, Week, Month and List, only their own visits, and no People control. A tap opens the visit. */
export const TechSchedule: Story = {
  ...phone,
  args: { start: schedule },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("radio", { name: "Week" })).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: /People/ })).toBeNull()
    await expect(canvas.getByRole("button", { name: /Unscheduled/ })).toBeInTheDocument()
  },
}

/** Tomorrow's visits are one press away, and a tap opens the visit (the gate code and the access note are on it). */
export const TechWeek: Story = {
  ...phone,
  args: { start: schedule },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Next day" }))
    await expect(await canvas.findByText("Aspen Ct")).toBeInTheDocument()
  },
}

/** List: the office's visits grid, a row opens the visit. */
export const TechList: Story = {
  ...phone,
  args: { start: schedule },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("radio", { name: "List" }))
  },
}

/** A visit sent Later from Not done waits on Unscheduled, and Place puts it on a day from the phone. */
export const UnscheduledPlace: Story = {
  ...phone,
  render: () => {
    const world = fieldWorld({ stops: STOPS, me: PEOPLE[1]!, today: TODAY, nowMinutes: minutesAt(NOW) })
    const store = fieldStore(world)
    store.dispatch({ type: "add-unscheduled", job: jobOfStop(STOPS[3]!, TODAY) })
    return <FieldSchedule world={world} store={store} onOpenVisit={() => undefined} toastSeconds={0} />
  },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Unscheduled/ }))
    const b = body(canvasElement)
    await expect(await b.findByRole("button", { name: /^Schedule Paul/ })).toBeInTheDocument()
  },
}

/** Search: the magnifier opens the office's search; a tech finds their own customers, jobs and days, and can always add a customer. */
export const SearchOpen: Story = {
  ...phone,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Search" }))
    const b = body(canvasElement)
    await userEvent.type(await b.findByPlaceholderText(/Search by name/), "andrea")
    await expect((await b.findAllByText("Andrea Dalton")).length).toBeGreaterThan(0)
    await waitFor(() => expect(b.getByText("New customer")).toBeInTheDocument())
  },
}

/** Needs action on My day: the office's list, "Late" in its words, a row opens its visit in place. It is the inbox: there is no bell. */
export const NeedsAction: Story = {
  ...phone,
  args: { stops: PAST_WINDOW, now: minutesAt(LATE_NOW) },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Needs action" })).toBeInTheDocument()
    await expect(canvas.getByText(/is late/)).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: "Inbox" })).toBeNull()
  },
}

/** Done, unpaid shows in the same list, and a day with nothing to do draws no card. */
export const NeedsActionUnpaid: Story = { ...phone, args: { stops: FINISHED } }
export const NothingNeeds: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("heading", { name: "Needs action" })).toBeNull()
  },
}

/** No signal on My day: the banner says what waits to send; the day is still readable from the phone's copy. */
export const Offline: Story = {
  ...phone,
  args: { offline: true, start: { at: "visit", id: (STOPS.find((s) => !s.done) ?? STOPS[0]!).id } },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Mark done" }))
    await expect((await canvas.findAllByRole("status"))[0]).toHaveTextContent("No signal. 1 waiting to send.")
    await expect(canvas.getByText(/^Mark done, /)).toBeInTheDocument()
  },
}

/** Offline, a card cannot be charged and nothing is queued for it: the app's words are "No signal." */
export const OfflineCollect: Story = {
  ...phone,
  args: { offline: true, start: { at: "paid", id: (STOPS.find((s) => !s.done) ?? STOPS[0]!).id } },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /Charge|Collect|Pay|Record/ }))
    await expect((await canvas.findAllByText("No signal.")).length).toBeGreaterThan(0)
  },
}

/** Back online, a write the server refuses stays on the phone with the server's words and two buttons. */
export const Refused: Story = {
  ...phone,
  args: {
    start: { at: "visit", id: (STOPS.find((s) => !s.done) ?? STOPS[0]!).id },
    sendWaiting: async () => ({ ok: false, gone: true }),
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Mark done" }))
    await expect(await canvas.findByText("That page is not here.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Try again" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Remove" })).toBeInTheDocument()
  },
}
