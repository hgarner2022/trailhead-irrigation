"use client"

import { cn } from "@/lib/utils"
import { fieldTabSpec, type FieldRole, type FieldTabId } from "./field-tabs"

// The phone app's bottom bar, drawn from `fieldTabSpec` (one spec for both roles): the navy bar, an icon over a label on every tab, ONE active style (a filled orange pill behind the icon, the label in white), and a count only on Needs action.
// It is fixed to the bottom of the phone column (never wider than the phone, whatever the viewport) and pads for the safe area.

export interface FieldTabBarProps {
  role: FieldRole
  active: FieldTabId
  /** open rows waiting on this person; the only count in the bar */
  needs?: number
  onSelect: (id: FieldTabId) => void
  className?: string
}

export function FieldTabBar({ role, active, needs = 0, onSelect, className }: FieldTabBarProps) {
  const tabs = fieldTabSpec(role)
  return (
    <nav aria-label="Main" data-slot="field-tabbar" className={cn("fixed inset-x-0 bottom-0 z-40 before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-cream before:to-transparent mx-auto w-full max-w-[430px] border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground", className)}>
      <ul className="flex">
        {tabs.map(({ id, label, icon: Icon }) => {
          const here = id === active
          return (
            <li key={id} className="min-w-0 flex-1">
              <button
                type="button"
                aria-current={here ? "page" : undefined}
                onClick={() => onSelect(id)}
                className={cn("flex min-h-14 w-full cursor-pointer flex-col items-center gap-0.5 px-1 pt-1.5 pb-1.5 type-admin-dense font-medium leading-tight whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset", here ? "text-sidebar-primary-foreground" : "text-sidebar-foreground/80")}
              >
                <span className={cn("relative flex h-7 w-12 items-center justify-center rounded-full", here && "bg-sidebar-primary")}>
                  <Icon className="size-5" aria-hidden />
                  {id === "needs" && needs > 0 && (
                    <span data-slot="tab-count" className="absolute -top-1 right-0 inline-flex min-w-4 items-center justify-center rounded-full bg-cream px-1 type-admin-dense font-semibold text-navy tabular-nums">
                      <span className="sr-only">{`${needs} waiting`}</span>
                      <span aria-hidden>{needs}</span>
                    </span>
                  )}
                </span>
                {label}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
