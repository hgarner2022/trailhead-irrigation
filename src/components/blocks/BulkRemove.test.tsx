// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { DataGrid, type GridColumnDef } from "./DataGrid"
import { useBulkRemove } from "./BulkRemove"

interface Row {
  id: string
  kept: boolean
}
const columns: GridColumnDef<Row>[] = [{ accessorKey: "id", header: "Name" }]
const rows: Row[] = [{ id: "a", kept: false }, { id: "b", kept: true }]

function List({ onDelete }: { onDelete: (r: Row[]) => void }) {
  const bulk = useBulkRemove<Row>({ noun: ["request", "requests"], onDelete, deleteStays: (r) => (r.kept ? "Made into a quote" : undefined) })
  return (
    <>
      <DataGrid columns={columns} data={rows} getRowId={(r: Row) => r.id} bulkActions={bulk.actions} />
      {bulk.dialog}
    </>
  )
}

afterEach(cleanup)

describe("bulk delete", () => {
  it("asks first, deletes only what may go and names what stays", async () => {
    const onDelete = vi.fn()
    const user = userEvent.setup()
    render(<List onDelete={onDelete} />)
    await user.click(screen.getByRole("checkbox", { name: "Select all" }))
    await user.click(screen.getByRole("button", { name: "Delete" }))
    expect(onDelete).not.toHaveBeenCalled()
    expect(screen.getByText("Made into a quote: 1 request stays as it is.")).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Delete 1 request" }))
    expect(onDelete).toHaveBeenCalledWith([rows[0]])
  })
})
