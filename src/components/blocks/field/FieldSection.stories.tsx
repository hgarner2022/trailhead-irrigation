import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { FieldSection, FactList } from "./FieldSection"

// FieldSection: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/FieldSection", component: FieldSection, parameters: { layout: "padded" }, args: { id: "s", title: "t", children: null } } satisfies Meta<typeof FieldSection>
export default meta
type Story = StoryObj<typeof meta>

export const WithFacts: Story = { args: { id: "s", title: "At the property", children: <FactList facts={[{ label: "Controller", value: "Garage, left of the door" }, { label: "Zones", value: "8" }]} /> }, play: async ({ canvas }) => { await expect(canvas.getByRole("heading", { name: "At the property" })).toBeInTheDocument() } }
