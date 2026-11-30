import { ChevronRight } from "lucide-react"
import { StatusPill } from "@/components/blocks/StatusPill"
import { cn } from "@/lib/utils"
import { isPastWindow, type RouteStop } from "./field-model"

// The rest of a day, one row per stop in route order (docs/audit/2026-11-30/field-app.md, sketch 1): the route number in a circle, the street,
// the service and the window, and at the right the one mark a done stop carries, its money in the status pill's words (Paid, Unpaid, Invoice
// sent). A stop that is not done shows nothing at the right but the way in; one past its window says so in gold. Each row is one 64px button
// that opens the visit. `readOnly` draws the same rows as plain lines (the week, where nothing is opened).

export interface RouteListProps {
  rows: RouteStop[]
  /** minutes after midnight now, for "Past its window"; left out on a day that is not today */
  now?: number
  onOpen?: (id: string) => void
  readOnly?: boolean
  label: string
}

function RowText({ row, past }: { row: RouteStop; past: boolean }) {
  return (
    <>
      <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-base font-semibold tabular-nums", row.done ? "bg-stone text-muted-foreground" : "bg-navy/10 text-navy")}>
        {row.route}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-lg font-semibold leading-snug text-navy [overflow-wrap:anywhere]">{row.street}</span>
        <span className="text-base text-foreground">
          {row.service} · {row.window}
        </span>
        {past && <span className="text-base font-medium text-warning-ink">Past its window</span>}
      </span>
      {row.done && row.money !== "not-yet" && <StatusPill status={row.money} size="lg" className="shrink-0" />}
      {row.done && row.money === "not-yet" && <StatusPill status="done" size="lg" className="shrink-0" />}
    </>
  )
}

export function RouteList({ rows, now, onOpen, readOnly, label }: RouteListProps) {
  return (
    <ul aria-label={label} data-slot="field-route-list" className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
      {rows.map((row) => {
        const past = now !== undefined && isPastWindow(row, now)
        const name = `Stop ${row.route}, ${row.street}, ${row.service}, ${row.window}${row.done ? `, ${row.moneyWord || "Done"}` : ""}`
        return (
          <li key={row.id}>
            {readOnly ? (
              <div className="flex min-h-16 items-center gap-3 px-4 py-3">
                <RowText row={row} past={past} />
              </div>
            ) : (
              <button type="button" aria-label={name} onClick={() => onOpen?.(row.id)} className="flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <RowText row={row} past={past} />
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
