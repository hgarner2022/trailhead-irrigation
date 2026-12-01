import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { minutesAt, myDay } from "./field-model"
import { AREAS, FINISHED, LATE_NOW, NOTHING_TODAY, NOW, PAST_WINDOW, STOPS, TODAY } from "./field-fixture"
import { MyDayScreen } from "./MyDayScreen"

// My day, the tech's Home (Storybook only). Tech Two's Thursday, November 12, 2026 at 11:20 am: the 8 am blowout is done and paid by Venmo, the
// next stop is a Season Pass blowout at 206 Coal Creek Dr with a gate code, and three more follow. "Every visit is done." (the day finished)
// was approved Nov 30 2026; the screen reader says "On my way, sent". Every other word is already on an admin or customer screen.

const meta = {
  title: "Admin/Tech view/My day",
  component: MyDayScreen,
  args: { areas: AREAS, day: myDay(STOPS, TODAY), now: minutesAt(NOW), onOpen: fn(), onMyWay: fn(async () => ({ ok: true as const })), onTab: fn() },
} satisfies Meta<typeof MyDayScreen>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

/** The next stop first: street large, customer and service, the window, the gate code as one calm callout, Directions, Call and Text as a quiet row, and On my way in the sticky bar. */
export const NextStop: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument()
    await expect(canvas.getByText("206 Coal Creek Dr")).toBeInTheDocument()
    await expect(canvas.getByText("4512")).toBeInTheDocument()
    await expect(canvas.getByText("Side gate sticks. Lift the latch and push.")).toBeInTheDocument()
    await expect(canvas.getByRole("link", { name: "Directions to 206 Coal Creek Dr" })).toHaveAttribute("href", expect.stringContaining("google.com/maps"))
    await expect(canvas.getByRole("button", { name: "On my way" })).toBeInTheDocument()
    // the admin's Today groups: one done, three ahead (the next visit is the card, not in the list)
    await expect(canvas.getByRole("heading", { name: "1 done today" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "3 ahead today" })).toBeInTheDocument()
  },
}

/** The same day at laptop width: one calm column in the middle, nothing else on the page. */
export const NextStopLaptop: Story = { ...laptop }

/** On my way is confirmed once in the visit panel's words; after Send text the card reads Active and its primary is Open visit. */
export const OnMyWaySent: Story = {
  ...phone,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "On my way" }))
    const dialog = within(canvasElement.ownerDocument.body)
    await userEvent.click(await dialog.findByRole("button", { name: "Send text" }))
    await expect(await canvas.findByRole("button", { name: "Open visit" })).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: "On my way" })).toBeNull()
  },
}

/** 12:30 pm: the 10 to 12 visit is still the next one and says Past its window in gold. */
export const PastWindow: Story = {
  ...phone,
  args: { day: myDay(PAST_WINDOW, TODAY), now: minutesAt(LATE_NOW) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Past its window")).toBeInTheDocument()
  },
}

/** Every visit done: one line over the list of what was done, each with its money word: "Every visit is done." (approved Nov 30 2026) */
export const DayFinished: Story = {
  ...phone,
  args: { day: myDay(FINISHED, TODAY) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Every visit is done.")).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: /done today/ })).toBeInTheDocument()
  },
}

/** Nothing booked today: the admin's own words, and the bar to the week. */
export const NothingToday: Story = {
  ...phone,
  args: { day: myDay(NOTHING_TODAY, TODAY) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing booked today.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Schedule" })).toBeInTheDocument()
  },
}

const paid = STOPS.map((s) => (s.id === "f2" ? { ...s, done: true, money: "paid" as const, moneyWord: "Paid, card" } : s))

/** After a payment: the one line it leaves at the top ("Paid, card. Receipt emailed to Christopher."), then the next stop, the repair at Any time. */
export const AfterPayment: Story = {
  ...phone,
  args: { day: myDay(paid, TODAY), notice: "Paid, card. Receipt emailed to Christopher." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Paid, card.")
    await expect(canvas.getByText("153 Weld County Rd 5")).toBeInTheDocument()
  },
}
