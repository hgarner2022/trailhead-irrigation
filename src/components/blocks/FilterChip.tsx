"use client"

import { ChevronDown, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

// The ONE filter chip of the admin: a button that names what it filters and opens a checkbox menu that stays open, so several values can be changed in one visit. Lifted out of the DataGrid's
// toolbar (which draws it unchanged) so a list that is not a grid filters the same way (the Schedule's Unscheduled list). Chosen, it takes the soft orange of a filter that is on. `summary`
// "values" (the grid) writes the chosen values after the label, "Status: Open, Complete", with a clear button; "count" (a narrow panel) writes how many, "Town 2", and an option may show how many
// rows it holds. `touch` makes it 44 px below 1280, for a chip inside a sheet. Controlled; pure props.

export interface FilterChipOption {
  value: string
  label: string
  /** how many rows the choice holds, shown quietly at the right of its line */
  count?: number
}

export interface FilterChipProps {
  label: string
  options: readonly FilterChipOption[]
  chosen: readonly string[]
  onChange: (chosen: string[]) => void
  /** the chip's own clear button ("values" only); defaults to `onChange([])` */
  onClear?: () => void
  disabled?: boolean
  summary?: "values" | "count"
  touch?: boolean
}

export function FilterChip({ label, options, chosen, onChange, onClear, disabled, summary = "values", touch }: FilterChipProps) {
  const active = chosen.length > 0
  const names = options.filter((o) => chosen.includes(o.value)).map((o) => o.label).join(", ")
  return (
    <span
      data-slot="data-grid-chip"
      className={cn(
        "inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg border type-admin-label",
        touch && "max-xl:h-11",
        active ? "border-primary/40 bg-primary/10 text-primary-deep" : "border-border bg-background text-foreground",
      )}
    >
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-active={active}
            disabled={disabled}
            aria-label={summary === "count" && active ? `${label}, ${chosen.length} chosen` : undefined}
            className={cn("inline-flex h-full cursor-pointer items-center gap-1 rounded-lg px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50", summary === "count" && "xl:px-2.5")}
          >
            {summary === "count" ? label : active ? `${label}: ${names}` : label}
            {summary === "count" && active ? (
              <span aria-hidden data-slot="filter-count" className="type-admin-dense inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-dark px-1 font-semibold tabular-nums leading-none text-white">{chosen.length}</span>
            ) : (
              <ChevronDown className="size-3.5" aria-hidden />
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {options.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={chosen.includes(option.value)}
              // Radix closes the menu after a select; this one stays open so several values can be changed in one visit
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(checked) => onChange(checked ? [...chosen, option.value] : chosen.filter((v) => v !== option.value))}
              className={cn(touch && "max-xl:min-h-(--control-touch)")}
            >
              {option.label}
              {option.count !== undefined && <span aria-hidden className="ml-auto pl-6 tabular-nums text-muted-foreground">{option.count}</span>}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {active && summary === "values" && (
        <button
          type="button"
          aria-label={`Clear ${label} filter`}
          disabled={disabled}
          onClick={() => (onClear ? onClear() : onChange([]))}
          className="flex h-full cursor-pointer items-center pr-2 pl-1 hover:text-primary-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </span>
  )
}
