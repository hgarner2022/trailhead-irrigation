import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { PersonAvatar } from "./PersonAvatar"

const meta = { title: "Blocks/PersonAvatar", component: PersonAvatar, args: { name: "Aaron Lee" } } satisfies Meta<typeof PersonAvatar>
export default meta
type Story = StoryObj<typeof meta>

/** No photo: the initials of the name. */
export const Initials: Story = { render: (args) => <div className="m-6"><PersonAvatar {...args} /></div> }

/** A photo, at the three sizes. */
export const Photo: Story = {
  render: () => (
    <div className="m-6 flex items-center gap-4">
      {(["sm", "default", "lg"] as const).map((size) => (
        <PersonAvatar key={size} name="Ryan Garner" photo="/images/ryan-avatar.jpg" size={size} />
      ))}
    </div>
  ),
}

/** Each person's own Schedule colour, then the plain navy. */
export const Colours: Story = {
  render: () => (
    <div className="m-6 flex items-center gap-4">
      {["Ryan Garner", "Aaron Lee", "Cassie Moore", "Dana Ruiz", "Eli Park"].map((name, i) => (
        <PersonAvatar key={name} name={name} colour={i} />
      ))}
      <PersonAvatar name="Hannah Garner" />
    </div>
  ),
}
