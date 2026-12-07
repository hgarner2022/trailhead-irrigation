import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { PhoneList } from "./PhoneList"
import { useState } from "react"

// PhoneList: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Blocks/PhoneList", component: PhoneList, parameters: { layout: "padded" }, args: { rows: [], query: "", onQuery: () => {}, placeholder: "p", emptyTitle: "e" } } satisfies Meta<typeof PhoneList>
export default meta
type Story = StoryObj<typeof meta>

const rows = [{ id: "1", title: "Christopher Bishop", line: "Season Pass 2027", status: "scheduled" as const, when: "Thu, Nov 12", money: "$95 unpaid" }, { id: "2", title: "Nick Larson", line: "Repair", status: "needs-a-day" as const, money: "$145 unpaid" }, { id: "3", title: "Amy Reyes", line: "Fall blowout", status: "paid" as const, money: "Paid" }]
const filters = [{ id: "stage", label: "Status", options: [{ value: "open", label: "Open" }, { value: "done", label: "Complete" }], value: [] as string[] }]
/** One search box, one Filter button, short cards: the pill says Unscheduled once, there is no dash, no Columns, no Export. */
export const Jobs: Story = { args: { rows, query: "", onQuery: fn(), placeholder: "Search jobs", filters, onFilter: fn(), onOpen: fn(), emptyTitle: "No jobs match." }, play: async ({ canvas, args }) => { await expect(canvas.getAllByText("Unscheduled")).toHaveLength(1); await expect(canvas.queryByText("-")).toBeNull(); await expect(canvas.queryByRole("button", { name: /Columns|Export/ })).toBeNull(); await userEvent.click(canvas.getByRole("button", { name: /Nick Larson/ })); await expect(args.onOpen).toHaveBeenCalledWith("2") } }
export const FilterOpen: Story = { args: { ...Jobs.args!, filters: [{ ...filters[0]!, value: ["open"] }] }, play: async ({ canvas, canvasElement }) => { await userEvent.click(canvas.getByRole("button", { name: "Filter, 1 on" })); await expect(await within(canvasElement.ownerDocument.body).findByRole("checkbox", { name: "Open" })).toHaveAttribute("aria-checked", "true") } }
export const NoMatch: Story = { args: { ...Jobs.args!, rows: [], query: "zzz" }, play: async ({ canvas }) => { await expect(canvas.getByText("No jobs match.")).toBeInTheDocument() } }
export const Live: Story = { args: Jobs.args, render: function Render(a) { const [q, setQ] = useState(""); return <PhoneList {...a} query={q} onQuery={setQ} rows={a.rows.filter((r) => r.title.toLowerCase().includes(q.toLowerCase()))} /> }, play: async ({ canvas }) => { await userEvent.type(canvas.getByRole("searchbox"), "nick"); await expect(canvas.getAllByRole("listitem")).toHaveLength(1) } }
