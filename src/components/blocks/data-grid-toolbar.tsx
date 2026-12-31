"use client"

import { useState } from "react"
import type { RowData } from "@tanstack/react-table"
import { ArrowDown, ArrowUp, Download, Search, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { FilterChip } from "./FilterChip"
import { downloadCsv, rowsToCsv } from "./data-grid-csv"
import { PhoneFilterButton, PhoneFilterSheet } from "./PhoneList"
import { SELECT_COLUMN, headerText, type GridTable } from "./data-grid-table"

// The row of controls above a DataGrid (search, filter chips, the Columns menu,
// Export CSV) and the bulk bar that mounts under it while rows are selected.
// Every menu is non-modal so the rest of the grid stays usable while one is open.

export interface GridSearch {
  column: string
  placeholder: string
}

export interface GridFilter {
  column: string
  label: string
  options: { value: string; label: string }[]
}

export interface GridBulkAction<T> {
  label: string
  /** removes something: drawn in the destructive colour */
  destructive?: boolean
  /** `clear` unticks the rows, for when the action has gone through */
  onClick: (rows: T[], clear: () => void) => void
}

interface ToolbarProps<T extends RowData> {
  table: GridTable<T>
  /** The record name column: never hidden, never moved */
  nameId: string
  search?: GridSearch
  filters: GridFilter[]
  exportName?: string
  disabled?: boolean
  /** a phone (the grid is drawn as cards): ONE search box and ONE Filter button that opens a sheet with every filter; no Columns and no Export (Hannah, Dec 1 2026: the row of menus took half the screen) */
  phone?: boolean
}

// Radix closes the menu after a select; these menus stay open so several
// columns can be changed in one visit.
const keepOpen = (event: Event, then?: () => void) => {
  event.preventDefault()
  then?.()
}

function SearchBox<T extends RowData>({ table, search, disabled }: Pick<ToolbarProps<T>, "table" | "search" | "disabled">) {
  const column = search ? table.getColumn(search.column) : undefined
  if (!search || !column) return null
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        aria-label={search.placeholder}
        placeholder={search.placeholder}
        disabled={disabled}
        value={String(column.getFilterValue() ?? "")}
        onChange={(event) => column.setFilterValue(event.target.value || undefined)}
        className="h-9 w-56 max-w-full pl-9"
      />
    </div>
  )
}

function GridFilterChip<T extends RowData>({ table, filter, disabled }: { table: GridTable<T>; filter: GridFilter; disabled?: boolean }) {
  const column = table.getColumn(filter.column)
  const chosen = (column?.getFilterValue() as string[] | undefined) ?? []
  return <FilterChip label={filter.label} options={filter.options} chosen={chosen} disabled={disabled} onChange={(next) => column?.setFilterValue(next)} onClear={() => column?.setFilterValue(undefined)} />
}

function ColumnsMenu<T extends RowData>({ table, nameId, disabled }: Pick<ToolbarProps<T>, "table" | "nameId" | "disabled">) {
  const leaves = table.getAllLeafColumns()
  const pinned = leaves.filter((c) => c.id === SELECT_COLUMN || c.id === nameId)
  const columns = leaves.filter((c) => !pinned.includes(c))
  const visible = columns.filter((c) => c.getIsVisible())
  const label = (c: (typeof columns)[number]) => headerText(c.columnDef, c.id)
  // The pinned columns stay in front; a move skips hidden columns so it always changes what is on screen.
  const move = (id: string, step: -1 | 1) => {
    const order = columns.map((c) => c.id)
    const from = order.indexOf(id)
    let to = from + step
    while (to >= 0 && to < order.length && !columns[to].getIsVisible()) to += step
    if (to < 0 || to >= order.length) return
    order.splice(from, 1)
    order.splice(to, 0, id)
    table.setColumnOrder([...pinned.map((c) => c.id), ...order])
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-(--control-compact) px-3" disabled={disabled}>
          <SlidersHorizontal className="size-3.5" aria-hidden />
          Columns
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {columns.map((column) => {
          const name = label(column)
          const at = visible.indexOf(column)
          return (
            <div key={column.id} role="group" aria-label={name} className="flex items-center">
              <DropdownMenuCheckboxItem
                className="flex-1"
                checked={column.getIsVisible()}
                disabled={!column.getCanHide()}
                onSelect={keepOpen}
                onCheckedChange={(checked) => column.toggleVisibility(!!checked)}
              >
                {name}
              </DropdownMenuCheckboxItem>
              <DropdownMenuItem disabled={at <= 0} onSelect={(event) => keepOpen(event, () => move(column.id, -1))} className="px-1.5">
                <ArrowUp aria-hidden />
                <span className="sr-only">Move {name} up</span>
              </DropdownMenuItem>
              <DropdownMenuItem disabled={at < 0 || at === visible.length - 1} onSelect={(event) => keepOpen(event, () => move(column.id, 1))} className="px-1.5">
                <ArrowDown aria-hidden />
                <span className="sr-only">Move {name} down</span>
              </DropdownMenuItem>
            </div>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Every row that matches the search and filters, in the current sort, across
// all pages, with the visible columns. A column with `meta.csv` exports its
// written form instead of its sort value.
function ExportButton<T extends RowData>({ table, exportName, disabled }: Pick<ToolbarProps<T>, "table" | "exportName" | "disabled">) {
  const rows = table.getPrePaginatedRowModel().rows
  if (!exportName) return null
  const save = () => {
    const columns = table.getVisibleLeafColumns().filter((c) => c.id !== SELECT_COLUMN)
    const header = columns.map((c) => ({ id: c.id, header: headerText(c.columnDef, c.id) }))
    const records = rows.map((row) =>
      Object.fromEntries(columns.map((c) => [c.id, c.columnDef.meta?.csv ? c.columnDef.meta.csv(row.original as object) : row.getValue(c.id)])),
    )
    downloadCsv(exportName, rowsToCsv(header, records))
  }
  return (
    <Button variant="outline" className="h-(--control-compact) px-3" disabled={disabled || rows.length === 0} onClick={save}>
      <Download className="size-3.5" aria-hidden />
      Export {rows.length} {rows.length === 1 ? "row" : "rows"}
    </Button>
  )
}

/** The phone's toolbar: the search box at the row's width and the one Filter button (`PhoneList`'s own button and sheet). */
function PhoneToolbar<T extends RowData>({ table, search, filters, disabled }: Pick<ToolbarProps<T>, "table" | "search" | "filters" | "disabled">) {
  const [open, setOpen] = useState(false)
  const column = search ? table.getColumn(search.column) : undefined
  const valueOf = (id: string) => (table.getColumn(id)?.getFilterValue() as string[] | undefined) ?? []
  const shown = filters.map((f) => ({ id: f.column, label: f.label, options: f.options, value: valueOf(f.column) }))
  const active = shown.reduce((n, f) => n + f.value.length, 0)
  if (!column && filters.length === 0) return null
  return (
    <div data-slot="data-grid-toolbar" data-phone className="flex gap-2">
      {search && column && (
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label={search.placeholder} placeholder={search.placeholder} disabled={disabled} value={String(column.getFilterValue() ?? "")} onChange={(event) => column.setFilterValue(event.target.value || undefined)} className="h-(--control-touch) pl-9 md:h-(--control)" />
        </div>
      )}
      {filters.length > 0 && <PhoneFilterButton active={active} disabled={disabled} onClick={() => setOpen(true)} />}
      <PhoneFilterSheet open={open} onOpenChange={setOpen} filters={shown} onFilter={(id, value) => table.getColumn(id)?.setFilterValue(value.length ? value : undefined)} />
    </div>
  )
}

export function DataGridToolbar<T extends RowData>({ table, nameId, search, filters, exportName, disabled, phone }: ToolbarProps<T>) {
  const chipIds = filters.map((f) => f.column)
  const anyActive = table.state.columnFilters.some((f) => chipIds.includes(f.id))
  const clear = () => table.setColumnFilters((current) => current.filter((f) => !chipIds.includes(f.id)))
  if (phone) return <PhoneToolbar table={table} search={search} filters={filters} disabled={disabled} />
  return (
    <div data-slot="data-grid-toolbar" className="flex flex-wrap items-center gap-2">
      <SearchBox table={table} search={search} disabled={disabled} />
      {filters.map((filter) => (
        <GridFilterChip key={filter.column} table={table} filter={filter} disabled={disabled} />
      ))}
      {anyActive && (
        <Button variant="ghost" className="h-(--control-compact) px-3" onClick={clear} disabled={disabled}>
          Clear filters
        </Button>
      )}
      <div className="ml-auto flex items-center gap-2">
        <ColumnsMenu table={table} nameId={nameId} disabled={disabled} />
        <ExportButton table={table} exportName={exportName} disabled={disabled} />
      </div>
    </div>
  )
}

// Counts and acts only on selected rows the filters still show; a selection
// made before a filter is reported as hidden, never silently acted on. The
// live region is always mounted so the count is announced as it changes.
export function DataGridBulkBar<T extends RowData>({ table, actions }: { table: GridTable<T>; actions: GridBulkAction<T>[] }) {
  // a row that is gone (deleted) is no longer selected
  const here = new Set(table.getCoreRowModel().rows.map((row) => row.id))
  const selected = table.getSelectedRowIds().filter((id) => here.has(id)).length
  const present = table.getFilteredRowModel().rows.filter((row) => row.getIsSelected())
  const hidden = selected - present.length
  const text = selected === 0 ? "" : hidden > 0 ? `${present.length} selected, ${hidden} hidden by filters` : `${present.length} selected`
  return (
    <>
      <div data-slot="data-grid-live" aria-live="polite" className="sr-only">
        {text}
      </div>
      {selected > 0 && (
        <div data-slot="data-grid-bulk" className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-stone px-4 py-2 type-admin-body">
          <span className="font-medium">{text}</span>
          {actions.map((action) => (
            <Button key={action.label} size="sm" variant={action.destructive ? "destructive" : "outline"} disabled={present.length === 0} onClick={() => action.onClick(present.map((r) => r.original), () => table.resetRowSelection(true))}>
              {action.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => table.resetRowSelection(true)}>
            Clear
          </Button>
        </div>
      )}
    </>
  )
}
