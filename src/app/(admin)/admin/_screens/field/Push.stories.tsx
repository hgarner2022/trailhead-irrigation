import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { useState } from "react"
import { minutesAt, myDay } from "./field-model"
import { NOW, STOPS, TODAY, addPhoto, photo } from "./field-fixture"
import { FieldApp } from "./FieldApp"
import { MyDayScreen } from "./MyDayScreen"
import { NotificationSettingsScreen, PushOverview } from "./PushScreens"
import { PUSH_NOW, PUSH_SAMPLES } from "./push-fixture"
import { pushOf, pushesFor, type PushId } from "./push-model"

// Push notifications (Hannah said yes, Dec 2 2026; Storybook only, nothing is sent). No invented events: each push is a Needs action row or a message to the crew the office already has, with that alert's own name as the
// title and its own sentence as the body (`push-model.ts`; the table is in docs/plans/2026-12-01-field-flows.md, "Push notifications"). A tap opens the record in place, as the Needs action row does.
const meta = { title: "Admin/Tech view/Push notifications", component: PushOverview, args: { pushes: PUSH_SAMPLES, rows: PUSH_SAMPLES.flatMap((p) => (p.row ? [p.row] : [])), now: PUSH_NOW } } satisfies Meta<typeof PushOverview>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

/** An admin's lock screen: every push, then the Needs action list they map to. The muted bell marks a silent one (badge only). */
export const LockScreenAdmin: Story = {
  ...phone,
  play: async ({ canvas }) => {
    const list = within(canvas.getByRole("list", { name: "Notifications" }))
    await expect(list.getByText("Crew assigned")).toBeInTheDocument()
    await expect(list.getByText(/at 9:00 am, Repair, Paul Anderson, 312 Cherry Ave, Lafayette\.$/)).toBeInTheDocument()
    await expect(list.getAllByLabelText("Badge only")).toHaveLength(PUSH_SAMPLES.filter((p) => pushOf(p.id).silent).length)
    await expect(canvas.getByRole("heading", { name: "Needs action" })).toBeInTheDocument()
  },
}

const TECH_IDS = pushesFor("tech").map((p) => p.id)
const techPushes = PUSH_SAMPLES.filter((p) => TECH_IDS.includes(p.id))
/** A tech's lock screen: only the pushes about their own visits (assigned or moved to them, a customer's change, late, a text problem, complete and unpaid). */
export const LockScreenTech: Story = {
  ...phone,
  args: { pushes: techPushes, rows: techPushes.flatMap((p) => (p.row ? [p.row] : [])) },
  play: async ({ canvas }) => {
    const list = within(canvas.getByRole("list", { name: "Notifications" }))
    await expect(list.queryByText("Card failed")).toBeNull()
    await expect(list.getByText("Customer change")).toBeInTheDocument()
  },
}

function Settings({ role }: { role: "admin" | "tech" }) {
  const [off, setOff] = useState<PushId[]>(["card-expiring"])
  return <NotificationSettingsScreen role={role} off={off} onToggle={(id, on) => setOff((o) => (on ? o.filter((x) => x !== id) : [...o, id]))} onBack={fn()} />
}

/** One person's settings: a row per kind of push, on or off, in the alert's own name. */
export const SettingsAdmin: Story = {
  ...phone,
  render: () => <Settings role="admin" />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "Card expiring" })).not.toBeChecked()
    await userEvent.click(canvas.getByRole("checkbox", { name: "Late jobs" }))
    await expect(canvas.getByRole("checkbox", { name: "Late jobs" })).not.toBeChecked()
  },
}
export const SettingsTech: Story = {
  ...phone,
  render: () => <Settings role="tech" />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("checkbox")).toHaveLength(TECH_IDS.length)
    await expect(canvas.queryByRole("checkbox", { name: "Invoice past due" })).toBeNull()
  },
}

/** Under More in the app (an admin's; a tech has no More yet, see the flows doc): Notifications opens the settings. */
export const UnderMore: Story = {
  ...phone,
  render: () => <FieldApp role="admin" stops={STOPS} day={TODAY} now={minutesAt(NOW)} photos={[photo(1)]} addPhoto={addPhoto} />,
  play: async ({ canvas, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await canvas.findByRole("button", { name: /More/ }))
    await userEvent.click(await body.findByRole("button", { name: "Notifications" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Notifications" })).toBeInTheDocument()
    await expect(canvas.getByRole("checkbox", { name: "Crew assigned" })).toBeChecked()
  },
}

/** The first visit was just assigned: the one ask, in context on My day, before the system's own prompt. Never at launch. */
export const AskOnFirstVisit: Story = {
  ...phone,
  render: () => <MyDayScreen day={myDay(STOPS, TODAY)} now={minutesAt(NOW)} who="Aaron" askNotifications={{ onAllow: fn(), onLater: fn() }} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Tell you when a visit is assigned to you?" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Allow" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Not now" })).toBeInTheDocument()
  },
}
