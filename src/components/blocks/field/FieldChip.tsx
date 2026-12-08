import type { ReactNode } from "react"
import { StatusPill, type PillStatus } from "@/components/blocks/StatusPill"
import type { FieldTone } from "./field-kit"

// The field's status chip is the admin's `StatusPill` (one system): a tone picks the pill's own colour, the word is the label. Kept as a name so a screen can say "info" or "warn" without knowing the status keys.

const STATUS: Record<FieldTone, PillStatus> = { quiet: "lapsed", info: "today", good: "paid", warn: "owed", bad: "failed" }

export function FieldChip({ tone = "quiet", children, className }: { tone?: FieldTone; children: ReactNode; className?: string }) {
  return <StatusPill status={STATUS[tone]} label={String(children)} className={className} />
}
