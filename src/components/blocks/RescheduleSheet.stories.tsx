import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, waitFor, within } from "storybook/test"
import { fixtureCalendarDays } from "@/lib/booking/day-time"
import { RescheduleSheet } from "./RescheduleSheet"

const days = ["2027-04-29", "2027-04-30", "2027-05-05", "2027-05-07", "2027-05-12"]
const onPick = fn(async (_day: string): Promise<{ ok: boolean; message?: string }> => ({ ok: true }))
// The sheet is the booking form's day-and-time calendar: the soonest day selected, its times under it, her own time offered again, a button that names the day and the time. A customer picks a time
// whenever they pick a day (Hannah, Dec 3 2026); the day-only twins below stay for the live account page until `visits.pick` takes a start, and are hidden from the sidebar.
const offers = fixtureCalendarDays(60, "2027-04-15", "2027-05-14")
const onPickTime = fn(async (_pick: { day: string; start: string }): Promise<{ ok: boolean; message?: string }> => ({ ok: true }))
const timed = { offers, onPickTime, currentStart: "10:30" }
const HIDDEN = ["!dev", "!autodocs"]

const meta = {
  title: "Blocks/RescheduleSheet",
  component: RescheduleSheet,
  parameters: { layout: "padded" },
  args: { service: "Spring turn-on", address: "480 Briggs St", currentDay: "2027-04-28", days, textHref: "sms:+19706927270?&body=Hi%20Ryan", onPick, ...timed },
} satisfies Meta<typeof RescheduleSheet>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const
const open = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: /^Pick (another day|a day)/ }))
}
const noTimes = { offers: undefined, onPickTime: undefined, currentStart: undefined } as const

export const ClosedPhone: Story = { ...phone }
/** The calendar and its times: the soonest day is selected and marked, her own day is marked Your day, no time is chosen for her. */
export const OpenPhone: Story = { ...phone, play: open }
export const OpenLaptop: Story = { ...laptop, play: open }
/** A day tapped on a phone: its heading and its times come into view inside the sheet, over the fixed buttons, and focus stays on the day. Opening the sheet scrolls nothing. */
export const DayTappedPhone: Story = {
  ...phone,
  play: async (ctx) => {
    await open(ctx)
    const body = document.querySelector<HTMLElement>('[data-slot="sheet-body"]')!
    await expect(body.scrollTop).toBe(0)
    const day = within(document.body).getByRole("button", { name: /^Tuesday, April 20/ })
    await userEvent.click(day)
    await waitFor(() => {
      const times = document.querySelector('[data-slot="day-times"]')!.getBoundingClientRect()
      const port = body.getBoundingClientRect()
      expect(times.top).toBeGreaterThanOrEqual(port.top)
      expect(times.top).toBeLessThan(port.bottom - 100)
      expect(Math.min(times.bottom, times.top + port.height - 40)).toBeLessThanOrEqual(port.bottom + 1)
    }, { timeout: 3000 })
    await expect(day).toHaveFocus()
  },
}
/** A visit with no day yet: Pick a day and time, Book. */
export const NoDayPhone: Story = { ...phone, args: { currentDay: null, currentStart: null }, play: open }
/** A time tapped: the button names the day and the time, and the answer says "Moved to {day} at {time}". */
export const MovedPhone: Story = {
  ...phone,
  play: async (ctx) => {
    await open(ctx)
    await userEvent.click(within(document.body).getAllByRole("radio")[1]!)
    await userEvent.click(within(document.body).getByRole("button", { name: /^Move it to/ }))
    await expect(await within(document.body).findByText(/^Moved to \w+day, \w+ \d+ at \d+:\d\d (am|pm)\.$/)).toBeInTheDocument()
    await expect(within(document.body).queryByText(/time the day before/)).toBeNull()
  },
}
/** The move was refused: the handler's own words stay in the sheet, and the sheet stays open. */
export const RefusedPhone: Story = {
  ...phone,
  args: { onPickTime: fn(async (_pick: { day: string; start: string }): Promise<{ ok: boolean; message?: string }> => ({ ok: false, message: "That day is not one of the days on offer; pick another." })) },
  play: async (ctx) => {
    await open(ctx)
    await userEvent.click(within(document.body).getAllByRole("radio")[1]!)
    await userEvent.click(within(document.body).getByRole("button", { name: /^Move it to/ }))
    await expect(await within(document.body).findByRole("alert")).toHaveTextContent(/^That day is not one of the days on offer; pick another\.$/)
  },
}
/** Nothing open: say so and offer Text Ryan. */
export const NoOpenDaysPhone: Story = { ...phone, args: { offers: [] }, play: open }
// (Legacy, hidden) the old day-only sheet, still what the live account page draws until the handler stores a start.
export const DayOnlyOpenPhone: Story = { ...phone, tags: HIDDEN, args: noTimes, play: open }
export const DayOnlyNoDayPhone: Story = { ...phone, tags: HIDDEN, args: { ...noTimes, currentDay: null }, play: open }
export const DayOnlyNoOpenDaysPhone: Story = { ...phone, tags: HIDDEN, args: { ...noTimes, days: [] }, play: open }
export const DayOnlyRefusedPhone: Story = {
  ...phone,
  tags: HIDDEN,
  args: { ...noTimes, onPick: fn(async (_day: string): Promise<{ ok: boolean; message?: string }> => ({ ok: false, message: "That day is not one of the days on offer; pick another." })) },
  play: async (ctx) => {
    await open(ctx)
    await userEvent.click(within(document.body).getByRole("button", { name: /^Move it to/ }))
    // the handler's own words, as they are: no "Try again" after a refusal that retrying cannot change
    await expect(await within(document.body).findByRole("alert")).toHaveTextContent(/^That day is not one of the days on offer; pick another\.$/)
  },
}
export const DayOnlyMovedPhone: Story = {
  ...phone,
  tags: HIDDEN,
  args: noTimes,
  play: async (ctx) => {
    await open(ctx)
    await userEvent.click(within(document.body).getByRole("button", { name: /^Move it to/ }))
    await expect(await within(document.body).findByText("We sent you the new day.")).toBeInTheDocument()
  },
}
