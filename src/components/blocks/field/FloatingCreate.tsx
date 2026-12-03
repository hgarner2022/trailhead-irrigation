"use client"

import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// The round "+" at the bottom right (Jobber's quick create, Dec 3 2026): on Home, Schedule, Search, Messages and the list and record pages, one press opens New job, New quote and New customer. It sits above the tab bar and, when a screen
// pins an action bar, in that bar's own row at its right (the bar leaves room for it: `:has` rules in `ActionBar`), so it never covers a button; the frame adds the scroll-end padding so it never covers the last row either. It is not drawn on the stop, inside a sheet or a form.

export function FloatingCreate({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      data-slot="field-fab"
      aria-label="Create"
      onClick={onClick}
      className={cn(
        "fixed right-[max(1rem,calc(50%-215px+1rem))] bottom-[calc(var(--admin-tabbar-h)+1rem)] z-40 flex size-14 cursor-pointer items-center justify-center rounded-full bg-primary-dark text-white shadow-lg hover:bg-primary-deep",
        "[[data-slot=field-app]:has([data-slot=field-action-bar])_&]:bottom-[calc(var(--admin-tabbar-h)+0.5rem)]",
        FIELD_FOCUS,
        className,
      )}
    >
      <Plus className="size-7" aria-hidden />
    </button>
  )
}
