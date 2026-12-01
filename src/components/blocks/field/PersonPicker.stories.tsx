import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { PersonPicker } from "./PersonPicker"

// PersonPicker: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/PersonPicker", component: PersonPicker, parameters: { layout: "padded" }, args: { people: [], value: "me", onChange: () => {} } } satisfies Meta<typeof PersonPicker>
export default meta
type Story = StoryObj<typeof meta>

export const OwnerPicker: Story = { args: { people: [{ id: "p2", name: "Tech Two" }, { id: "p3", name: "Jordan Alvarez" }], value: "me", onChange: fn() }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("radio", { name: "All" })); await expect(args.onChange).toHaveBeenCalledWith("all") } }
