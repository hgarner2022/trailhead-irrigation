import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { PhotoStrip } from "./PhotoStrip"

// PhotoStrip: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/PhotoStrip", component: PhotoStrip, parameters: { layout: "padded" }, args: { photos: [] } } satisfies Meta<typeof PhotoStrip>
export default meta
type Story = StoryObj<typeof meta>

const url = "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='88' height='88'%3E%3Crect width='88' height='88' fill-opacity='.2'/%3E%3C/svg%3E"
export const WithPhotos: Story = { args: { photos: [{ id: "1", url, alt: "Visit photo" }, { id: "2", url, alt: "Visit photo" }], onAdd: fn() }, play: async ({ canvas }) => { await expect(canvas.getByRole("button", { name: "Add photo" })).toBeInTheDocument() } }
export const Uploading: Story = { args: { photos: [], uploading: true } }
export const UploadFailed: Story = { args: { photos: [], error: "Upload failed. Try again." }, play: async ({ canvas }) => { await expect(canvas.getByRole("alert")).toBeInTheDocument() } }
