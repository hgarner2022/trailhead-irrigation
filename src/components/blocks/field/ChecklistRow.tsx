"use client"

import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// One item of the visit's checklist, 72 high with a 32 px box that is easy to hit with a glove (the research, section 3: Housecall Pro puts the checklist right under the action buttons). The whole row is the switch.
// Done is navy with a check, and the word stays in full ink: the state is the box and `aria-checked`, never the colour of the text.

export interface ChecklistRowProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function ChecklistRow({ label, checked, onChange }: ChecklistRowProps) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)} className={cn("min-h-(--control-lg) flex w-full cursor-pointer items-center gap-3 px-5 py-2 text-left hover:bg-stone", FIELD_FOCUS, "focus-visible:ring-inset")}>
      <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-md border-2", checked ? "border-navy bg-navy text-white" : "border-navy bg-background")}>
        {checked && <Check className="size-4" />}
      </span>
      <span className="type-admin-body text-foreground">{label}</span>
    </button>
  )
}

/** The rows in one bordered card. */
export function ChecklistRows({ label, items, onChange, bare }: { label: string; items: { id: string; label: string; done: boolean }[]; onChange: (id: string, done: boolean) => void; /** inside a card that has its own edge */ bare?: boolean }) {
  return (
    <ul aria-label={label} className={cn("flex flex-col divide-y divide-border", !bare && "overflow-hidden rounded-lg border border-border bg-card")}>
      {items.map((i) => (
        <li key={i.id}>
          <ChecklistRow label={i.label} checked={i.done} onChange={(c) => onChange(i.id, c)} />
        </li>
      ))}
    </ul>
  )
}
