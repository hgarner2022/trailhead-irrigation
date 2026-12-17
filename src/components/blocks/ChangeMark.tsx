import { ArrowDown, ArrowUp } from "lucide-react"
import { cn } from "@/lib/utils"
import { money } from "@/lib/admin/format"

// A change against an earlier figure, in a table cell or beside a number (Reports, Dec 16 2026): an arrow, the amount and the percent, "↑ $200 · 20%".
// A rise and a fall are told apart by the arrow and by the word a screen reader hears ("up", "down"), never by colour alone; the colour says whether
// the movement is good for the business, as the stat tiles do (docs/DESIGN.md, Charts): more money in is good, more past due is not. With nothing to
// compare against it says so in words (`empty`), and a period that is not over says that instead of a number (`pending`). Tabular figures, one line.
// Pure render, server-safe.

export interface ChangeMarkProps {
  /** now less then, in whole units; null when there is nothing to compare against */
  amount: number | null
  /** whole percent; null when the earlier figure was 0 */
  percent?: number | null
  /** which direction is good for the business */
  goodWhen?: "up" | "down"
  /** "money" writes the amount as dollars; "count" as a plain number */
  unit?: "money" | "count"
  /** said in place of a figure when there is nothing to compare against */
  empty?: string
  /** said in place of a figure while the period is not over: "Month not over" */
  pending?: string
  className?: string
}

export function ChangeMark({ amount, percent = null, goodWhen = "up", unit = "money", empty = "No comparison", pending, className }: ChangeMarkProps) {
  const quiet = cn("whitespace-nowrap type-admin-body text-muted-foreground", className)
  if (pending) return <span data-slot="change-mark" data-state="pending" className={quiet}>{pending}</span>
  if (amount === null) return <span data-slot="change-mark" data-state="empty" className={quiet}>{empty}</span>
  if (amount === 0) return <span data-slot="change-mark" data-state="same" className={quiet}>No change</span>
  const up = amount > 0
  const good = goodWhen === "up" ? up : !up
  const Icon = up ? ArrowUp : ArrowDown
  const size = Math.abs(amount)
  return (
    <span data-slot="change-mark" data-state={up ? "up" : "down"} className={cn("inline-flex items-center gap-1 whitespace-nowrap type-admin-body tabular-nums", good ? "text-positive" : "text-warning", className)}>
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="sr-only">{up ? "up " : "down "}</span>
      <span className="font-medium">{unit === "money" ? money(size) : size.toLocaleString("en-US")}</span>
      {percent !== null && (
        <>
          <span aria-hidden className="text-muted-foreground">·</span>
          <span className="sr-only">, </span>
          <span>{Math.abs(percent)}%</span>
        </>
      )}
    </span>
  )
}
