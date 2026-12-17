import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { DataGrid, type GridColumnDef } from "./DataGrid"
import { DataGridTotalLine } from "./DataGridTotal"

// The total row is drawn by DataGrid, so the stories show it there: a grid whose money columns give `meta.total`.

interface Row { id: string; town: string; visits: number; revenue: number }
const ROWS: Row[] = [
  { id: "erie", town: "Erie", visits: 37, revenue: 6205 },
  { id: "longmont", town: "Longmont", visits: 38, revenue: 7520 },
  { id: "lafayette", town: "Lafayette", visits: 16, revenue: 2515 },
]
const sum = (rows: object[], f: (r: Row) => number) => (rows as Row[]).reduce((n, r) => n + f(r), 0)
const COLUMNS: GridColumnDef<Row>[] = [
  { id: "town", accessorFn: (r) => r.town, header: "Town", meta: { bare: true } },
  { id: "visits", accessorFn: (r) => r.visits, header: "Visits", meta: { align: "right", total: (rows) => String(sum(rows, (r) => r.visits)) } },
  { id: "revenue", accessorFn: (r) => r.revenue, header: "Revenue", meta: { align: "right", total: (rows) => `$${sum(rows, (r) => r.revenue).toLocaleString("en-US")}` }, cell: ({ row }) => `$${row.original.revenue.toLocaleString("en-US")}` },
]
const TOWNS = ROWS.map((r) => ({ value: r.town, label: r.town }))

const meta = {
  title: "Blocks/DataGridTotal",
  component: DataGridTotalLine,
  parameters: { layout: "padded", docs: { description: { component: "The total row of a DataGrid: each column that gives `meta.total`, over every row that matches the filters. On a phone it is one line under the cards." } } },
  globals: { viewport: { value: "laptop", isRotated: false } },
  args: { value: "$16,240" },
  render: () => <DataGrid columns={COLUMNS} data={ROWS} getRowId={(r) => r.id} filters={[{ column: "town", label: "Town", options: TOWNS }]} card={{ money: "revenue", when: ["visits"] }} exportName="work" />,
} satisfies Meta<typeof DataGridTotalLine>
export default meta
type Story = StoryObj<typeof meta>

/** The totals sit under their columns, and a filter changes them with the rows. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const total = () => canvasElement.querySelector("[data-slot=data-grid-total]")!
    await expect(total().textContent).toBe("Total91$16,240")
    await userEvent.click(within(canvasElement.querySelector<HTMLElement>("[data-slot=data-grid-toolbar]")!).getByRole("button", { name: "Town" }))
    await userEvent.click(await within(document.body).findByRole("menuitemcheckbox", { name: "Erie" }))
    await expect(total().textContent).toBe("Total37$6,205")
  },
}

/** No rows: no total row either. */
export const Empty: Story = {
  render: () => <DataGrid columns={COLUMNS} data={[]} getRowId={(r) => r.id} emptyTitle="No visits yet" emptyLine="Complete visits show here." />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-slot=data-grid-total]")).toBeNull()
  },
}

/** On a phone the grid is cards, and the money column's total is one line under them. */
export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect((await within(canvasElement).findByText("Total")).closest("[data-slot=data-grid-total]")?.textContent).toContain("$16,240")
  },
}
