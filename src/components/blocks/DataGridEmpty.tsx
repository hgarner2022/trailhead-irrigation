import { Button } from "@/components/ui/button"
import { EmptyState } from "./EmptyState"

// The one empty block of a list (docs/DESIGN.md, Tables): the table's single row and the phone's cards both draw it, so a Jobs list that
// is empty reads the same at 1280 and at 375. Rows exist but the search and filters hide every one: the no-match title and Clear filters.
// No rows at all: the empty title and its one line. Pure props.

export interface DataGridEmptyProps {
  hasData: boolean
  noMatchTitle: string
  emptyTitle: string
  emptyLine: string
  onClear: () => void
}

export function DataGridEmpty({ hasData, noMatchTitle, emptyTitle, emptyLine, onClear }: DataGridEmptyProps) {
  return hasData ? (
    <EmptyState
      title={noMatchTitle}
      action={
        <Button size="touch" variant="outline" onClick={onClear}>
          Clear filters
        </Button>
      }
    />
  ) : (
    <EmptyState title={emptyTitle} line={emptyLine} />
  )
}
