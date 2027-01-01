import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Avatar, AvatarFallback, AvatarImage } from "./avatar"

const meta = { title: "UI/Avatar", component: Avatar } satisfies Meta<typeof Avatar>
export default meta
type Story = StoryObj<typeof meta>

/** The three sizes, with initials and with a photo. */
export const Default: Story = {
  render: () => (
    <div className="m-6 flex items-center gap-4">
      {(["sm", "default", "lg"] as const).map((size) => (
        <Avatar key={size} size={size}>
          <AvatarFallback>AL</AvatarFallback>
        </Avatar>
      ))}
      {(["sm", "default", "lg"] as const).map((size) => (
        <Avatar key={size} size={size}>
          <AvatarImage src="/images/ryan-avatar.jpg" alt="" />
          <AvatarFallback>RG</AvatarFallback>
        </Avatar>
      ))}
    </div>
  ),
}
