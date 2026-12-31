"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CheckRow, PhoneFilterButton, PhoneFilterSheet, type PhoneListFilter } from "./PhoneList"
import { useMedia } from "./use-media"

// One Filter button for a narrow list beside something else (the Schedule's Unscheduled list): on a phone the bottom sheet every phone list uses, elsewhere a small menu under the button, one
// heading per filter and a checkbox per choice. A filter with only one choice narrows nothing, so it is left out (unless it is on); with none left there is no button. Controlled; pure props.

export interface FilterMenuProps {
  filters: readonly PhoneListFilter[]
  onFilter: (id: string, value: string[]) => void
}

export function FilterMenu({ filters, onFilter }: FilterMenuProps) {
  const [open, setOpen] = useState(false)
  const phone = useMedia("(max-width: 767px)")
  const useful = filters.filter((f) => f.options.length > 1 || f.value.length > 0)
  if (useful.length === 0) return null
  const active = useful.reduce((n, f) => n + f.value.length, 0)
  if (phone)
    return (
      <>
        <PhoneFilterButton active={active} onClick={() => setOpen(true)} />
        <PhoneFilterSheet open={open} onOpenChange={setOpen} filters={useful} onFilter={onFilter} />
      </>
    )
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <PhoneFilterButton active={active} className="h-(--control-touch) xl:h-(--control-compact)" />
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Filter" data-slot="filter-menu" className="flex max-h-(--radix-popover-content-available-height) w-64 flex-col gap-2 overflow-y-auto p-1.5">
        {useful.map((f) => (
          <fieldset key={f.id} className="min-w-0">
            <legend className="type-admin-caption px-2 pt-1 pb-0.5 text-muted-foreground">{f.label}</legend>
            {f.options.map((o) => (
              <CheckRow key={o.value} label={o.label} checked={f.value.includes(o.value)} className="min-h-9 rounded-lg px-2 max-xl:min-h-(--control-touch)" onToggle={() => onFilter(f.id, f.value.includes(o.value) ? f.value.filter((v) => v !== o.value) : [...f.value, o.value])} />
            ))}
          </fieldset>
        ))}
        {/* Clear stays in view under a long list */}
        {active > 0 && (
          <div className="sticky -bottom-1.5 -mx-1.5 -mb-1.5 flex shrink-0 border-t border-border bg-popover p-1.5">
            <Button type="button" variant="ghost" size="sm" className="flex-1" onClick={() => useful.forEach((f) => f.value.length && onFilter(f.id, []))}>
              Clear
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
