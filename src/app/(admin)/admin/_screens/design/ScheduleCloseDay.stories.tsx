import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { DesignShell } from "./DesignShell"
import { SchedulePrototype } from "./SchedulePrototype"
import { DAY_TOOLS } from "./day-tools-words"
import { pickDay } from "@/components/blocks/day-calendar-kit"

// Close this day and Move this day's visits: the screens as reviewed, on sample data (docs/plans/2027-01-01-close-a-day-research.md). Over the walkthrough's calendar: today is Thursday, Nov 12
// 2026 and the day shown is Friday, Nov 13, which it rains on. The day's heading has a small menu. Closing a day moves nothing and tells nobody; its visits then go where the person says:
// to one day (each keeps its time and person, what that breaks is listed first) or into Unscheduled. The app picks no day. Each state at a laptop and at 375. Nothing is sent or saved.

const LAPTOP = { viewport: { value: "laptop", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }
const RAIN_DAY = "2026-11-13"
const NEXT_DAY = "2026-11-16"

const meta = {
  title: "Screens/Schedule prototype/Close a day",
  component: SchedulePrototype,
  parameters: { layout: "fullscreen" },
  globals: LAPTOP,
  args: { view: "day", day: RAIN_DAY, dayTools: true, toastSeconds: 0 },
  render: (args) => (
    <DesignShell current="schedule">
      <SchedulePrototype {...args} />
    </DesignShell>
  ),
} satisfies Meta<typeof SchedulePrototype>
export default meta
type Story = StoryObj<typeof meta>

const body = () => within(document.body)
const phone = (s: Story): Story => ({ ...s, name: `${s.name ?? ""}, phone`, globals: PHONE })
/** The day's menu: the laptop's sits beside the day in the toolbar, the phone's at the end of the date row; only one is drawn at a width. */
const openMenu = async () => {
  const buttons = await body().findAllByRole("button", { name: /^More for Fri, Nov 13/ })
  await userEvent.click(buttons.find((b) => b.offsetParent !== null) ?? buttons[0]!)
}
/** The story ends with the menu shut: an open menu hides the page behind it from a screen reader, which the accessibility check reads as a fault. Press the three dots to see it. */
const closeMenu = async () => {
  await userEvent.keyboard("{Escape}")
  await waitFor(() => expect(body().queryByRole("menu")).toBeNull())
}
const choose = async (label: string) => userEvent.click(await body().findByRole("menuitem", { name: label }))
const dialog = async (name: string) => within(await body().findByRole("dialog", { name }))

export const DayMenu: Story = {
  name: "The day's menu",
  play: async () => {
    await openMenu()
    await expect(await body().findByRole("menuitem", { name: DAY_TOOLS.close })).toBeInTheDocument()
    await expect(body().getByRole("menuitem", { name: DAY_TOOLS.move })).toBeInTheDocument()
    await closeMenu()
  },
}
export const DayMenuPhone = phone(DayMenu)

export const CloseQuestion: Story = {
  name: "Close this day, the question",
  play: async () => {
    await openMenu()
    await choose(DAY_TOOLS.close)
    const d = await dialog(DAY_TOOLS.close)
    await expect(d.getByText(/Nobody can be booked on a closed day/)).toBeInTheDocument()
  },
}

export const ClosedDay: Story = {
  name: "A closed day",
  args: { state: { closed: [RAIN_DAY] } },
  play: async () => {
    await waitFor(() => expect(document.querySelector('[data-slot="day-count"]')?.textContent).toBe("Closed"))
    await openMenu()
    await expect(await body().findByRole("menuitem", { name: DAY_TOOLS.open })).toBeInTheDocument()
    await closeMenu()
  },
}
export const ClosedDayPhone = phone({ ...ClosedDay, play: undefined })

export const ClosedWeek: Story = {
  name: "A closed day in the week",
  args: { view: "week", state: { closed: [RAIN_DAY] } },
}

export const MoveToADay: Story = {
  name: "Move this day's visits, to a day",
  args: { state: { closed: [RAIN_DAY] } },
  play: async () => {
    await openMenu()
    await choose(DAY_TOOLS.move)
    const d = await dialog(DAY_TOOLS.move)
    await pickDay(d, userEvent, NEXT_DAY)
    await expect(d.getByText(DAY_TOOLS.keeps)).toBeInTheDocument()
    await expect(d.getByRole("button", { name: DAY_TOOLS.moveAndText })).toBeEnabled()
  },
}
export const MoveToADayPhone = phone(MoveToADay)

export const MoveToUnscheduled: Story = {
  name: "Move this day's visits, to Unscheduled",
  args: { state: { closed: [RAIN_DAY] } },
  play: async () => {
    await openMenu()
    await choose(DAY_TOOLS.move)
    const d = await dialog(DAY_TOOLS.move)
    await userEvent.click(d.getByRole("radio", { name: DAY_TOOLS.toUnscheduled }))
    await expect(d.getByText(DAY_TOOLS.waits)).toBeInTheDocument()
    await expect(d.getByRole("button", { name: DAY_TOOLS.moveUnscheduled })).toBeEnabled()
  },
}

export const Moved: Story = {
  name: "Moved, the toast with Undo",
  args: { state: { closed: [RAIN_DAY] } },
  play: async () => {
    await openMenu()
    await choose(DAY_TOOLS.move)
    const d = await dialog(DAY_TOOLS.move)
    await pickDay(d, userEvent, NEXT_DAY)
    await userEvent.click(d.getByRole("button", { name: "More ways to move" }))
    await choose(DAY_TOOLS.moveQuiet)
    await expect(await body().findByText(/visits? moved to Mon, Nov 16/)).toBeInTheDocument()
    await expect(body().getByRole("button", { name: "Undo" })).toBeInTheDocument()
  },
}

export const CloseThenMove: Story = {
  name: "Close a day with visits: where they go is asked next",
  play: async () => {
    await openMenu()
    await choose(DAY_TOOLS.close)
    const d = await dialog(DAY_TOOLS.close)
    await userEvent.click(d.getByRole("button", { name: DAY_TOOLS.close }))
    await expect(await body().findByRole("dialog", { name: DAY_TOOLS.move })).toBeInTheDocument()
  },
}
