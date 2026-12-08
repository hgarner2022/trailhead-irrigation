import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { Sun, WifiOff } from "lucide-react"
import { AppSignIn, FieldEmpty, FieldError, FieldHeader, FieldLoading, OfflineBanner, PermissionAsk, UpdateRequired } from "@/components/blocks/field"
import { minutesAt, myDay } from "./field-model"
import { NOW, STOPS, TODAY } from "./field-fixture"
import { FieldShell } from "./FieldShell"
import { MyDayScreen, NOTIFICATIONS_ASK } from "./MyDayScreen"

// The app's states and its first run (Storybook only): sign in with an email and then the code from the email, permissions asked in context, offline with what waits to send, an error with Try again, loading rows and "update the app".
const meta = { title: "Admin/Tech view/App states", component: FieldShell, args: { header: null, children: null } } satisfies Meta<typeof FieldShell>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

export const SignIn: Story = {
  ...phone,
  render: () => <AppSignIn onSend={fn()} />,
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("Work email"), "ryan@trailheadirrigation.com")
    await expect(canvas.getByRole("button", { name: "Send link" })).toBeEnabled()
  },
}
export const SignInCode: Story = { ...phone, render: () => <AppSignIn step="code" email="ryan@trailheadirrigation.com" /> }
export const SignInDenied: Story = { ...phone, render: () => <AppSignIn step="denied" email="x@example.com" /> }

export const Permission: Story = {
  ...phone,
  render: () => (
    <FieldShell header={<FieldHeader title="206 Coal Creek Dr" line="Christopher Bishop · Fall blowout" />}>
      <PermissionAsk kind="location" title="Use your location for Directions?" line="Only while the app is open." />
      <PermissionAsk kind="notifications" title={NOTIFICATIONS_ASK.title} line={NOTIFICATIONS_ASK.line} />
    </FieldShell>
  ),
}

/** No signal: a banner with what waits, the day still readable from the phone's copy. */
export const Offline: Story = {
  ...phone,
  render: () => <MyDayScreen day={myDay(STOPS, TODAY)} now={minutesAt(NOW)} offline={{ waiting: 2 }} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("No signal. 2 waiting to send.")
  },
}
export const Failed: Story = {
  ...phone,
  render: () => (
    <FieldShell header={<FieldHeader title="Schedule" />}>
      <FieldError title="Couldn't load your day." line="Your changes are safe on this phone." onRetry={fn()} />
    </FieldShell>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
  },
}
export const Loading: Story = {
  ...phone,
  render: () => (
    <FieldShell header={<FieldHeader title="Schedule" />}>
      <FieldLoading />
    </FieldShell>
  ),
}
export const EmptyDay: Story = {
  ...phone,
  render: () => (
    <FieldShell header={<FieldHeader title="Schedule" line="Thursday, November 12" />}>
      <FieldEmpty icon={Sun} title="Nothing booked today." />
      <OfflineBanner />
      <FieldEmpty icon={WifiOff} title="No signal." />
    </FieldShell>
  ),
}
export const Update: Story = { ...phone, render: () => <UpdateRequired onUpdate={fn()} /> }
