"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

// The Schedule's day strip (decided Dec 2 2026: ONE Schedule that opens on today). Today first, then the next days, then Week (the office Schedule's own word for the days in one list). One row of 48px chips that
// scrolls sideways; the chosen one is navy. Pressing Today from any day snaps back. Pure props.

export interface DayStripItem {
  value: string
  label: string
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" })
/** "Fri 13" */
export const stripLabel = (day: string): string => `${WEEKDAY.format(new Date(`${day}T12:00:00Z`))} ${Number(day.slice(8, 10))}`

export const WEEK = "week"
export const TODAY = "today"

export function DayStrip({ items, value, onChange, className }: { items: DayStripItem[]; value: string; onChange: (value: string) => void; className?: string }) {
  const row = useRef<HTMLDivElement>(null)
  // the chosen chip is always in view: Week is the last chip and a screen that opens on it must show it lit, not scrolled out of sight
  useEffect(() => {
    const el = row.current
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (el && on) el.scrollTo?.({ left: Math.max(0, on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2), behavior: "auto" })
  }, [value])
  return (
    <div ref={row} role="group" aria-label="Day" data-slot="field-day-strip" className={cn("-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]", className)}>
      {items.map((i) => (
        <button key={i.value} type="button" aria-pressed={i.value === value} onClick={() => onChange(i.value)} className={cn("flex min-h-(--control-touch) shrink-0 snap-start cursor-pointer items-center rounded-lg border px-4 type-admin-label outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", i.value === value ? "border-navy bg-navy text-white" : "border-border bg-card text-navy hover:bg-stone")}>
          {i.label}
        </button>
      ))}
    </div>
  )
}
