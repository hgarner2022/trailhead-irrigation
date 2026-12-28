"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { optionClass, optionGroup } from "./option-styles"
import { useKeyboardFocus } from "./keyboard-focus"

// One row of single-choice chips with counts (docs/plans/2026-12-02-field-app-holistic-design.md, 5.7): narrows one list to a handful of known kinds. 44 px chips, wraps to a second row, one row that scrolls sideways with an edge fade (the day strip's pattern), the chosen one navy. Pure props.
export interface FieldChipItem {
  value: string
  label: string
  count?: number
}

export function FieldChips({ items, value, onChange, label, className }: { items: FieldChipItem[]; value: string; onChange: (value: string) => void; label: string; className?: string }) {
  const row = useRef<HTMLDivElement>(null)
  // the ring is the keyboard's: a tap on a chip leaves no orange edge round its navy fill
  const kbd = useKeyboardFocus()
  // the chosen chip is in view whenever it changes (a link in from Home opens on it)
  useEffect(() => {
    const el = row.current
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (el && on) el.scrollTo?.({ left: Math.max(0, on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2), behavior: "auto" })
  }, [value])
  return (
    <div ref={row} role="group" aria-label={label} data-slot="field-chips" data-kbd={kbd.shown || undefined} {...kbd.handlers} className={cn(optionGroup, "-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]", className)}>
      {items.map((i) => (
        <button key={i.value} type="button" aria-pressed={i.value === value} onClick={() => onChange(i.value)} className={cn("flex min-h-(--control-touch) shrink-0 snap-start items-center gap-1.5 px-4 type-admin-label", optionClass({ selected: i.value === value, focus: "selfKbd" }))}>
          {i.label}
          {i.count !== undefined && <span className="tabular-nums">{i.count}</span>}
        </button>
      ))}
    </div>
  )
}
