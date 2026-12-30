"use client"

import { useMemo, useState } from "react"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { GridColumnDef } from "./data-grid-table"
import { columnId } from "./data-grid-table"

// The row of views over a list (docs/plans/2026-12-29-list-views-research.md): each view names what it shows and counts it, and the first one is what
// opens. A view is a test and, when its rows read in their own order, a sort. The screen hands the chosen rows to its `DataGrid`, whose search and
// filters then narrow inside the view. A link that arrives with a filter
// opens the view that holds what it asks for (`initial`), so it never lands on an empty list.

export interface ListView<T> {
  id: string
  label: string
  test: (row: T) => boolean
  sort?: (a: T, b: T) => number
}

/** The rows of one view, in its order. */
export function rowsOfView<T>(rows: readonly T[], view: ListView<T>): T[] {
  const kept = rows.filter(view.test)
  return view.sort ? kept.sort(view.sort) : kept
}

/** Which view is open (`initial`, else the first), its rows, and every view's count. */
export function useListViews<T>(rows: T[], views: readonly ListView<T>[], initial?: string) {
  const [chosen, setView] = useState(initial)
  const view = views.find((v) => v.id === chosen) ?? views[0]!
  const data = useMemo(() => rowsOfView(rows, view), [rows, view])
  const tabs = views.map((v) => ({ id: v.id, label: v.label, count: rows.filter(v.test).length }))
  return { data, view: view.id, setView, tabs }
}

/** The columns in the order named; a column not named keeps its place after them. */
export function inOrder<T extends object>(columns: GridColumnDef<T>[], ids: readonly string[]): GridColumnDef<T>[] {
  const at = (c: GridColumnDef<T>) => (ids.indexOf(columnId(c)) + 1 || ids.length + 1)
  return [...columns].sort((a, b) => at(a) - at(b))
}

export interface ViewTabsProps {
  tabs: { id: string; label: string; count: number }[]
  value: string
  onChange: (id: string) => void
}

/** The tabs themselves: one line, scrolling sideways on a phone. */
export function ViewTabs({ tabs, value, onChange }: ViewTabsProps) {
  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList variant="line" aria-label="Views" className="h-11! w-full max-w-full justify-start overflow-x-auto border-b border-border p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => (
          <TabsTrigger key={t.id} value={t.id} aria-controls={undefined} className="min-h-(--control-touch) flex-none px-3 after:bottom-0! data-[state=active]:font-semibold">
            {t.label}
            <span className="tabular-nums text-muted-foreground">{t.count}</span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
