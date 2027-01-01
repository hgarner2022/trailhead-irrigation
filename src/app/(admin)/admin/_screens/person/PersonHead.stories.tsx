import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { ToastProvider } from "@/components/blocks/Toast"
import { PersonHead } from "./PersonHead"

// The top of a person's page: their picture or initials, name and role line, and the photo buttons. Nothing is uploaded here: the actions answer at once.

const actions = { set: async () => ({ ok: true as const, data: undefined }), remove: async () => ({ ok: true as const, data: undefined }), send: async () => "person-photos/p/me.jpg" }

const meta = {
  title: "Screens/Person head",
  component: PersonHead,
  args: { personId: "person_truck-1", name: "Ryan Garner", line: "Admin, takes visits", colour: 0, actions },
  render: (args) => (
    <ToastProvider>
      <div className="max-w-3xl">
        <PersonHead {...args} />
      </div>
    </ToastProvider>
  ),
} satisfies Meta<typeof PersonHead>
export default meta
type Story = StoryObj<typeof meta>

const phone = { viewport: { value: "phone", isRotated: false } }

/** No photo yet: initials on their Schedule colour, and Add photo. */
export const Initials: Story = {}
export const InitialsPhone: Story = { globals: phone }

/** With a photo: Replace and Remove. */
export const Photo: Story = { args: { photo: "/images/ryan-avatar.jpg" } }
export const PhotoPhone: Story = { args: { photo: "/images/ryan-avatar.jpg" }, globals: phone }

/** A person who takes no visits: navy initials. A person not saved yet has no buttons. */
export const NoVisitsNotSaved: Story = { args: { name: "Hannah Garner", line: "Admin, takes no visits", colour: undefined, actions: undefined } }

/** Remove says what happened. */
export const RemoveTest: Story = {
  name: "Remove (test)",
  args: { photo: "/images/ryan-avatar.jpg" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole("button", { name: "Remove" }))
    await expect(await canvas.findByText("Photo removed")).toBeVisible()
  },
}
