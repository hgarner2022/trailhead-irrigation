"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useKeyboardFocus } from "../keyboard-focus"
import { fieldTabSpec, type FieldRole, type FieldTabId } from "./field-tabs"

// The phone app's bottom bar, drawn from `fieldTabSpec` (one spec for both roles): the navy bar, an icon over a label on every tab, ONE active style (a filled orange pill behind the icon, the label in white), and a count only on Messages.
// It is fixed to the bottom of the phone column (never wider than the phone, whatever the viewport) and pads for the safe area.

export interface FieldTabBarProps {
  role: FieldRole
  /** the lit tab; none while one of More's lists is the screen (one active style: a tab is lit only when it is the place) */
  active: FieldTabId | null
  /** conversations waiting on this person (the last message had trouble); the only count in the bar. Replies are not modelled, so there is no unread count. */
  messages?: number
  onSelect: (id: FieldTabId) => void
  className?: string
}

export function FieldTabBar({ role, active, messages = 0, onSelect, className }: FieldTabBarProps) {
  const tabs = fieldTabSpec(role)
  return (
    <nav aria-label="Main" data-slot="field-tabbar" className={cn("fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground", className)}>
      <ul className="flex">
        {tabs.map(({ id, label, icon: Icon }) => {
          const here = id === active
          return (
            <li key={id} className="min-w-0 flex-1">
              <TabButton here={here} onClick={() => onSelect(id)}>
                <span className={cn("relative flex h-7 w-12 items-center justify-center rounded-full group-data-[kbd]:ring-2 group-data-[kbd]:ring-sidebar-ring group-data-[kbd]:ring-offset-1 group-data-[kbd]:ring-offset-sidebar", here && "bg-sidebar-primary")}>
                  <Icon className="size-5" aria-hidden />
                  {id === "messages" && messages > 0 && (
                    <span data-slot="tab-count" className="absolute -top-1 right-0 inline-flex min-w-4 items-center justify-center rounded-full bg-cream px-1 type-admin-dense font-semibold text-navy tabular-nums">
                      <span className="sr-only">{`${messages} waiting`}</span>
                      <span aria-hidden>{messages}</span>
                    </span>
                  )}
                </span>
                {label}
              </TabButton>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** The ring shows for the keyboard only and follows the pill's round shape (never a square box round a tab that was tapped). */
function TabButton({ here, onClick, children }: { here: boolean; onClick: () => void; children: ReactNode }) {
  const kbd = useKeyboardFocus()
  return (
    <button type="button" aria-current={here ? "page" : undefined} onClick={onClick} data-kbd={kbd.shown || undefined} {...kbd.handlers} className={cn("group flex min-h-14 w-full cursor-pointer flex-col items-center gap-0.5 px-1 pt-1.5 pb-1.5 type-admin-dense font-medium leading-tight whitespace-nowrap outline-hidden", here ? "text-sidebar-primary-foreground" : "text-sidebar-foreground/80")}>
      {children}
    </button>
  )
}
