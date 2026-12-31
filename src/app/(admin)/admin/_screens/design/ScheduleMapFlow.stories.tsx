import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { DesignShell } from "./DesignShell"
import { ScheduleMapFlow } from "./ScheduleMapFlow"

// PROPOSED, for review (docs/plans/2026-12-31-schedule-map.md): from an Unscheduled visit to a day, step by step. Today is Monday, April 5, 2027. Nothing is saved or sent.
const WIDE = { viewport: { value: "wide", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }

const meta = {
  title: "Screens/Schedule map flow (Dec 31, proposed)",
  component: ScheduleMapFlow,
  parameters: { layout: "fullscreen" },
  globals: WIDE,
  render: (args) => (
    <DesignShell current="schedule">
      <ScheduleMapFlow {...args} />
    </DesignShell>
  ),
} satisfies Meta<typeof ScheduleMapFlow>
export default meta
type Story = StoryObj<typeof meta>

const schedule: Story["play"] = async () => {
  const card = await within(document.body).findByRole("region", { name: "Nick Larson" })
  await userEvent.click(within(card).getByRole("button", { name: /^Schedule Nick Larson/ }))
  await expect(await within(document.body).findByRole("dialog", { name: "Schedule visit" })).toBeInTheDocument()
}

export const Step1Open: Story = { name: "1. The calendar beside Unscheduled" }
export const Step2Chosen: Story = { name: "2. A visit pressed: its Recommended time on that day", args: { choose: "Nick Larson" } }
export const Step3Map: Story = { name: "3. Map pressed: the same visit and day on the map", args: { choose: "Nick Larson", map: true } }
export const Step4Schedule: Story = { name: "4. Schedule pressed", args: { choose: "Nick Larson", map: true }, play: schedule }
export const Step5Move: Story = { name: "5. A Scheduled pin pressed: Edit moves it or gives it to someone else", args: { open: "s-1", map: true } }
const oneCity: Story["play"] = async () => {
  const body = within(document.body)
  await userEvent.click(await body.findByRole("button", { name: /^Filter/ }))
  await userEvent.click(await body.findByRole("checkbox", { name: /^Longmont/ }))
  // the phone's sheet closes with Done, the laptop's menu with Escape
  const done = body.queryByRole("button", { name: "Done" })
  if (done) await userEvent.click(done)
  else await userEvent.keyboard("{Escape}")
}
export const Step6City: Story = { name: "6. A sitting: filter to one city, then take them one at a time", args: { map: true }, play: oneCity }
export const Step1Phone: Story = { ...Step1Open, name: "1. Phone", globals: PHONE }
export const Step2Phone: Story = { ...Step2Chosen, name: "2. Phone", globals: PHONE }
export const Step4Phone: Story = { ...Step4Schedule, name: "4. Phone", args: { choose: "Nick Larson" }, globals: PHONE }
// on a phone the list is a sheet over the Schedule: it is closed first, then the pressed visit's card shows
const closeList: Story["play"] = async () => {
  const list = await within(document.body).findByRole("dialog", { name: /^Unscheduled/ })
  await userEvent.click(within(list).getByRole("button", { name: /close/i }))
  await userEvent.click(await within(document.body).findByText("Weld County Rd 5"))
}
export const Step5Phone: Story = { ...Step5Move, name: "5. Phone", args: { map: false }, globals: PHONE, play: closeList }
export const Step6Phone: Story = { ...Step6City, name: "6. Phone", globals: PHONE }
