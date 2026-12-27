"use client"

import { CalendarPlus, FileText, UserPlus, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// The "+" sheet's body: three rows, 72 high, the three things a person may start from anywhere (the brief, Dec 1: Book a job, Send a quote, New customer). One tap opens that sheet; nothing is typed here.

export type CreateKind = "book" | "quote" | "customer"

const ROWS: { id: CreateKind; label: string; icon: LucideIcon }[] = [
  { id: "book", label: "New job", icon: CalendarPlus },
  { id: "quote", label: "New quote", icon: FileText },
  { id: "customer", label: "New customer", icon: UserPlus },
]

export function QuickCreate({ onPick, className }: { onPick: (kind: CreateKind) => void; className?: string }) {
  return (
    <ul data-slot="field-quick-create" className={cn("flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-card", className)}>
      {ROWS.map(({ id, label, icon: Icon }) => (
        <li key={id}>
          <button type="button" onClick={() => onPick(id)} className={cn("min-h-(--control-lg) flex w-full cursor-pointer items-center gap-4 px-4 text-left hover:bg-stone", FIELD_FOCUS, "focus-visible:ring-inset")}>
            <Icon className="size-7 text-navy" aria-hidden />
            <span className="type-admin-label text-navy">{label}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
