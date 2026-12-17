import { cn } from "@/lib/utils"
import { TableCell, TableFooter, TableRow } from "@/components/ui/table"

// The total row of a DataGrid (Reports, Dec 16 2026: every report table ends in its totals, as Jobber's do). A column that gives
// `meta.total` gets its total under it, over every row that matches the search and the filters on every page, so a filter chip changes the
// total with the rows. The first cell says "Total". It is one heavier row on the header's grey, inside the table so its figures sit under
// their columns in the same tabular figures. Below `md`, where the grid is cards, the total of the card's money column is one line under
// the cards (`DataGridTotalLine`). DataGrid draws both; nothing else does.

export interface GridTotalCell {
  id: string
  /** the column's total, already written; nothing for a column with none */
  text?: string
  right?: boolean
  className?: string
}

export function DataGridTotalRow({ cells }: { cells: readonly GridTotalCell[] }) {
  return (
    <TableFooter data-slot="data-grid-total" className="bg-stone">
      <TableRow className="h-11 bg-stone hover:bg-stone">
        {cells.map((cell, i) => (
          <TableCell key={cell.id} className={cn("type-admin-label whitespace-nowrap", cell.right && "text-right tabular-nums", cell.className)}>
            {cell.text ?? (i === 0 ? "Total" : null)}
          </TableCell>
        ))}
      </TableRow>
    </TableFooter>
  )
}

export function DataGridTotalLine({ value, label = "Total" }: { value: string; label?: string }) {
  return (
    <p data-slot="data-grid-total" className="flex items-baseline justify-between gap-3 rounded-lg border border-border bg-stone px-4 py-3 type-admin-label">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </p>
  )
}
