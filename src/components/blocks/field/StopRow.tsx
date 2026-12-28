import { Children, type ReactNode } from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { FieldChip } from "./FieldChip"
import { FIELD_FOCUS, type FieldTone } from "./field-kit"

// One stop in a list (compact, 72 high): the time at the left, the street over "Customer · service", and at the right the one state a done stop carries (Paid, Unpaid, Invoice sent) or Past its window in gold.
// A done stop has a check where the time was. The whole row is one button; `readOnly` draws the week as plain lines. No number in a circle, no chevron: the list is the order.

export interface FieldStopRowProps {
  time: string
  street: string
  line: string
  done?: boolean
  state?: { tone: FieldTone; label: string }
  onOpen?: () => void
  readOnly?: boolean
  /** the row's name for a screen reader */
  name?: string
}

function Body({ time, street, line, done, state }: FieldStopRowProps) {
  return (
    <>
      <span className="flex w-14 shrink-0 items-center type-admin-label text-navy tabular-nums">{done ? <Check className="size-6 text-positive-deep" aria-label="Complete" /> : time}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="type-admin-label text-navy [overflow-wrap:anywhere]">{street}</span>
        <span className="type-admin-meta text-foreground">{line}</span>
        {state && <FieldChip tone={state.tone} className="mt-1 self-start">{state.label}</FieldChip>}
      </span>
    </>
  )
}

export function FieldStopRow(props: FieldStopRowProps) {
  const { onOpen, readOnly, name } = props
  const cls = "min-h-(--control-lg) flex w-full items-center gap-3 px-4 py-3 text-left"
  if (readOnly) return <div className={cls}><Body {...props} /></div>
  return (
    <button type="button" aria-label={name} onClick={onOpen} className={cn(cls, "cursor-pointer hover:bg-stone", FIELD_FOCUS, "focus-visible:ring-inset")}>
      <Body {...props} />
    </button>
  )
}

/** A list of stop rows in one bordered card, divided by hairlines. */
export function FieldStopList({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <ul aria-label={label} data-slot="field-stop-list" className={cn("flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-card", className)}>
      {Children.toArray(children).map((c, i) => (
        <li key={i}>{c}</li>
      ))}
    </ul>
  )
}
