"use client"

import { CalendarDays, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { DayPopoverField } from "./DayField"
import { CUSTOM_RANGE, rangeWords, type RangeChoice, type RangePreset } from "./date-range"

// The ONE date range of a report (Reports, Dec 16 2026; Jobber's reports open with the same control): a button that names the range chosen
// ("Last 12 months") and opens the presets as a menu, with the days it stands for written beside it ("Dec 1, 2025 to Nov 12, 2026") so the
// reader never has to work out what "this year" means today. "Custom range" shows two day fields, From and To, each the product's one
// calendar (`DayPopoverField`); a From after the To moves the To with it, so the range is never backwards. Controlled; pure props. The presets
// come from `rangePresets(today)` in `date-range.ts`.

export interface DateRangeFieldProps {
  presets: readonly RangePreset[]
  value: RangeChoice
  onChange: (value: RangeChoice) => void
  /** the earliest and latest day a custom range may hold */
  min: string
  max: string
  /** what the range is of, read aloud: "Date range" */
  label?: string
  className?: string
}

export function DateRangeField({ presets, value, onChange, min, max, label = "Date range", className }: DateRangeFieldProps) {
  const custom = value.key === CUSTOM_RANGE
  const name = custom ? "Custom range" : (presets.find((p) => p.key === value.key)?.label ?? "Custom range")
  const pick = (key: string) => {
    if (key === CUSTOM_RANGE) return onChange({ key, range: value.range })
    const preset = presets.find((p) => p.key === key)
    if (preset) onChange({ key, range: preset.range })
  }
  const setFrom = (from: string | null) => from && onChange({ key: CUSTOM_RANGE, range: { from, to: from > value.range.to ? from : value.range.to } })
  const setTo = (to: string | null) => to && onChange({ key: CUSTOM_RANGE, range: { from: to < value.range.from ? to : value.range.from, to } })
  return (
    <div data-slot="date-range" className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="h-(--control-compact) type-admin-label" aria-label={`${label}, ${name}, ${rangeWords(value.range)}`}>
            <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
            {name}
            <ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-48">
          <DropdownMenuRadioGroup value={value.key} onValueChange={pick}>
            {presets.map((p) => (
              <DropdownMenuRadioItem key={p.key} value={p.key} className="min-h-(--control-touch) md:min-h-9">
                {p.label}
              </DropdownMenuRadioItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuRadioItem value={CUSTOM_RANGE} className="min-h-(--control-touch) md:min-h-9">
              Custom range
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {custom ? (
        <div data-slot="date-range-custom" className="flex flex-wrap items-center gap-2">
          <DayPopoverField label="From" value={value.range.from} onChange={setFrom} from={min} to={max} className="w-auto" />
          <span className="type-admin-body text-muted-foreground">to</span>
          <DayPopoverField label="To" value={value.range.to} onChange={setTo} from={min} to={max} className="w-auto" />
        </div>
      ) : (
        <p data-slot="date-range-words" className="type-admin-meta text-muted-foreground">
          {rangeWords(value.range)}
        </p>
      )}
    </div>
  )
}
