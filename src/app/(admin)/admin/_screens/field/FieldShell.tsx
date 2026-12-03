"use client"

import type { ReactNode } from "react"
import { useFieldColumn } from "@/components/blocks/field"
import { cn } from "@/lib/utils"
import { useFieldType } from "./use-field-type"

// The frame of a field screen (docs/DESIGN.md, "Field app"). The field app has no shell of its own (Hannah, Dec 1 2026, one shell): inside the office's phone shell it is only the page, the header, the content and ONE pinned
// bar that sits above the shell's tab bar; standalone (a story of one screen) it draws its own cream column so the screen can be looked at alone. The page scrolls under the bar.

export interface FieldShellProps {
  banner?: ReactNode
  header: ReactNode
  /** the pinned action bar */
  bar?: ReactNode
  children: ReactNode
  className?: string
}

export function FieldShell({ banner, header, bar, children, className }: FieldShellProps) {
  useFieldType()
  const { inShell, column } = useFieldColumn()
  return (
    <div data-slot="field-shell" className={cn("flex flex-col", inShell ? "" : "min-h-dvh bg-cream text-foreground", className)}>
      {banner}
      {header}
      {inShell ? <div className={cn(column, "flex flex-1 flex-col gap-5 pt-2 pb-4")}>{children}</div> : <main className={cn(column, "flex flex-1 flex-col gap-5 pt-4 pb-6")}>{children}</main>}
      {bar && <div className={cn("z-30", inShell ? "fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] mx-auto w-full max-w-[430px] before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-cream before:via-cream/80 before:to-transparent" : "sticky bottom-0")}>{bar}</div>}
      {bar && inShell && <div aria-hidden className="h-20" />}
    </div>
  )
}
