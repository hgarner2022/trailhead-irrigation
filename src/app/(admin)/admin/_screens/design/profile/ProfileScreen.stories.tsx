import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { DesignShell } from "../DesignShell"
import { ProfileScreen } from "./ProfileScreen"
import { AARON, AARON_REQUESTS, PROFILE_TODAY, RYAN, RYAN_TIME_OFF, SAMPLE_PHOTO } from "./profile-fixture"

// PROTOTYPE for Hannah's review (docs/plans/2026-12-28-personal-settings-time-off-research.md). Profile is opened from the account menu (bottom left on a
// laptop, the initials on a phone), which now has its Profile row. A tech asks for time off; an admin's own is added at once.

const meta = {
  title: "Admin/Profile",
  component: ProfileScreen,
  parameters: { layout: "fullscreen" },
  args: { me: AARON, requests: AARON_REQUESTS, today: PROFILE_TODAY },
  render: (args) => (
    <DesignShell current="profile" tech={args.me.role === "tech"} profileHref="#profile" user={{ initials: args.me.name.split(" ").map((w) => w[0]).join(""), name: args.me.name.split(" ")[0]!, photo: args.me.photo }}>
      <ProfileScreen {...args} />
    </DesignShell>
  ),
} satisfies Meta<typeof ProfileScreen>
export default meta
type Story = StoryObj<typeof meta>

const phone = { viewport: { value: "phone", isRotated: false } }

/** Aaron, a tech: one request waiting, two approved, one declined with Ryan's line. */
export const Tech: Story = {}
export const TechPhone: Story = { globals: phone }

/** The request form: today's Time off dialog with "Request time off". */
export const TechRequesting: Story = { args: { defaultAsking: true } }
export const TechRequestingPhone: Story = { args: { defaultAsking: true }, globals: phone }

/** A tech with a photo: it is in the account menu too. Staff only; a customer never sees it. */
export const TechWithPhoto: Story = { args: { me: { ...AARON, photo: SAMPLE_PHOTO } } }
export const TechWithPhotoPhone: Story = { args: { me: { ...AARON, photo: SAMPLE_PHOTO } }, globals: phone }

/** A tech with nothing yet. */
export const TechEmpty: Story = { args: { requests: [] } }

/** Ryan, an admin: his own time off is added at once, and he may change his email. */
export const Admin: Story = { args: { me: RYAN, requests: RYAN_TIME_OFF } }
export const AdminPhone: Story = { args: { me: RYAN, requests: RYAN_TIME_OFF }, globals: phone }
