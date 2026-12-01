"use client"

import type { ReactNode } from "react"
import { FIELD_COLUMN } from "@/components/blocks/field"
import { cn } from "@/lib/utils"

// The frame of every field screen (docs/DESIGN.md, "Field app"): the admin's cream page, one column, an optional banner (offline) above the header, the header, the screen's content, and ONE pinned bottom that holds the
// ActionBar and, on the tab screens, the tab bar under it. The shell is the only thing that pins; the page scrolls under the bottom, so no padding hacks and the same code runs under the phone frame the walk draws.

export interface FieldShellProps {
  banner?: ReactNode
  header: ReactNode
  /** the ActionBar */
  bar?: ReactNode
  /** the AppTabBar */
  tabs?: ReactNode
  children: ReactNode
  className?: string
}

export function FieldShell({ banner, header, bar, tabs, children, className }: FieldShellProps) {
  return (
    <div data-slot="field-shell" className={cn("flex min-h-dvh flex-col bg-cream text-foreground", className)}>
      {banner}
      {header}
      <main className={cn(FIELD_COLUMN, "flex flex-1 flex-col gap-5 pt-4 pb-6")}>{children}</main>
      {(bar || tabs) && (
        <div className="sticky bottom-0 z-40">
          {bar}
          {tabs}
        </div>
      )}
    </div>
  )
}
