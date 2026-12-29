import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { DesignShell } from "../DesignShell"
import { HomeRequest, PeopleRequest } from "./TimeOffApproval"
import { AARON_REQUESTS } from "./profile-fixture"

// PROTOTYPE for Hannah's review: Ryan's side of a time off request (docs/plans/2026-12-28-personal-settings-time-off-research.md).

const NOW = "2027-04-14T16:00:00Z"

const meta = {
  title: "Admin/Time off request",
  component: HomeRequest,
  parameters: { layout: "fullscreen" },
  args: { requests: AARON_REQUESTS, now: NOW },
  render: (args) => (
    <DesignShell current="home" profileHref="#profile">
      <HomeRequest {...args} />
    </DesignShell>
  ),
} satisfies Meta<typeof HomeRequest>
export default meta
type Story = StoryObj<typeof meta>

const phone = { viewport: { value: "phone", isRotated: false } }

/** Home, Needs action: the request's row with Review. */
export const HomeRow: Story = {}
export const HomeRowPhone: Story = { globals: phone }

/** The request, opened: who, when, their note, the visits already on that day, Approve and Decline. */
export const Review: Story = { args: { defaultOpen: true } }
export const ReviewPhone: Story = { args: { defaultOpen: true }, globals: phone }

/** Settings, People: the same request waiting on the person's Time off row. */
export const InSettings: Story = {
  render: (args) => (
    <DesignShell current="settings">
      <PeopleRequest {...args} />
    </DesignShell>
  ),
}
