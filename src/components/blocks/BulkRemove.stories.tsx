import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { DataGrid, type GridColumnDef } from "./DataGrid"
import { useBulkRemove } from "./BulkRemove"

interface Row {
  id: string
  name: string
  kept: boolean
}
const columns: GridColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }]
const ROWS: Row[] = [
  { id: "1", name: "Rosa Delgado", kept: false },
  { id: "2", name: "Sam Ito", kept: false },
  { id: "3", name: "Andrea Dalton", kept: true },
]

function Demo({ rows }: { rows: Row[] }) {
  const bulk = useBulkRemove<Row>({
    noun: ["request", "requests"],
    onArchive: () => undefined,
    onDelete: () => undefined,
    deleteStays: (r) => (r.kept ? "Made into a quote" : undefined),
    reasons: ["Spam", "Duplicate"],
  })
  return (
    <>
      <DataGrid columns={columns} data={rows} getRowId={(r: Row) => r.id} bulkActions={bulk.actions} defaultSelectedIds={rows.map((r) => r.id)} card={{ title: "name" }} />
      {bulk.dialog}
    </>
  )
}

const meta = { title: "Blocks/BulkRemove", component: Demo, parameters: { layout: "padded" }, args: { rows: ROWS } } satisfies Meta<typeof Demo>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { rows: [] } }
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
