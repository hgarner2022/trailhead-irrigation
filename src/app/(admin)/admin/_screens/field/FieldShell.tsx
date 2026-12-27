"use client"

import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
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
  // the pinned bar may be taller than a button (a reply box that grows): the page is padded by its own height, so the last row is never under it
  const barBox = useRef<HTMLDivElement>(null)
  const [barHeight, setBarHeight] = useState(80)
  useLayoutEffect(() => {
    const el = barBox.current
    if (!el || !inShell || typeof ResizeObserver === "undefined") return
    const measure = () => setBarHeight(Math.max(80, el.offsetHeight + 32))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [bar, inShell])
  return (
    <div data-slot="field-shell" className={cn("flex flex-col", inShell ? "" : "min-h-dvh bg-cream text-foreground", className)}>
      {banner}
      {header}
      {inShell ? <div className={cn(column, "flex flex-1 flex-col gap-5 pt-2 pb-4")}>{children}</div> : <main className={cn(column, "flex flex-1 flex-col gap-5 pt-4 pb-6")}>{children}</main>}
      {bar && <div ref={barBox} className={cn("z-30", inShell ? "fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] mx-auto w-full max-w-(--page-phone) before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-cream before:via-cream/80 before:to-transparent" : "sticky bottom-0")}>{bar}</div>}
      {bar && inShell && <div aria-hidden style={{ height: barHeight }} />}
    </div>
  )
}
