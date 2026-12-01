import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { BookJobSheet } from "./BookJobSheet"
import { NO_PICK } from "@/lib/booking/day-time"

// BookJobSheet: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/BookJobSheet", component: BookJobSheet, parameters: { layout: "padded" }, args: { query: "", onQuery: () => {}, results: [], onCustomer: () => {}, onClearCustomer: () => {}, services: [], service: "", onService: () => {}, offers: [], day: { day: null, start: null }, onDay: () => {} } } satisfies Meta<typeof BookJobSheet>
export default meta
type Story = StoryObj<typeof meta>

const base = { query: "", onQuery: fn(), results: [{ id: "c1", name: "Amy Reyes", line: "(303) 555-0101 · 3 Coal Creek Dr, Erie" }], onCustomer: fn(), onClearCustomer: fn(), services: [{ value: "turn-on", label: "Spring turn-on", detail: "$145" }, { value: "blowout", label: "Fall blowout", detail: "$95" }], service: "turn-on", onService: fn(), offers: [{ day: "2026-11-13", times: [{ start: "09:00", best: true }, { start: "10:30" }] }], day: NO_PICK, onDay: fn() }
export const FindCustomer: Story = { args: { ...base, query: "am" }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: /Amy Reyes/ })); await expect(args.onCustomer).toHaveBeenCalledWith("c1") } }
export const Chosen: Story = { args: { ...base, customer: base.results[0] } }
export const NoMatch: Story = { args: { ...base, query: "zz", results: [] }, play: async ({ canvas }) => { await expect(canvas.getByText("No customer found.")).toBeInTheDocument() } }

/** The office's New job also asks the zones (the price follows them), who takes it and a note. */
export const OfficeFields: Story = {
  args: { ...base, customer: base.results[0], zones: "8", onZones: fn(), who: { value: "me", options: [{ id: "me", name: "Ryan Garner" }, { id: "p2", name: "Tech Two" }], onChange: fn() }, notes: "", onNotes: fn() },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Zones" })).toBeInTheDocument()
    await expect(canvas.getByRole("radio", { name: "Tech Two" })).toBeInTheDocument()
    await expect(canvas.getByRole("textbox", { name: "Notes" })).toBeInTheDocument()
  },
}
