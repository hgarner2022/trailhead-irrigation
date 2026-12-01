"use client"

import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// Whose schedule (Hannah, Dec 1 2026: the only difference between a tech and Ryan is which schedule they see). A compact row of chips, Me first, then each person, then All, that scrolls sideways. Only an owner or an admin
// is given the picker; a tech's screen never draws it and sees only their own. 48 high, the minimum for a secondary control.

export interface PickerPerson {
  id: string
  name: string
}

export interface PersonPickerProps {
  people: PickerPerson[]
  /** "me", a person's id, or "all" */
  value: string
  onChange: (value: string) => void
  className?: string
}

export function PersonPicker({ people, value, onChange, className }: PersonPickerProps) {
  const items = [{ id: "me", name: "Me" }, ...people, { id: "all", name: "All" }]
  return (
    <div role="radiogroup" aria-label="Whose schedule" data-slot="person-picker" className={cn("-mx-4 flex gap-2 overflow-x-auto px-4 py-1", className)}>
      {items.map((p) => (
        <button key={p.id} type="button" role="radio" aria-checked={value === p.id} onClick={() => onChange(p.id)} className={cn("min-h-12 shrink-0 cursor-pointer rounded-full border px-5 type-admin-label", FIELD_FOCUS, value === p.id ? "border-navy bg-navy text-white" : "border-border bg-background text-navy hover:bg-stone")}>
          {p.name}
        </button>
      ))}
    </div>
  )
}
