"use client"

import { CalendarDays, Ellipsis, Sun, Users } from "lucide-react"
import { cn } from "@/lib/utils"

// The app's tab bar is the admin phone's own (`AdminTabBar`: the sidebar colours, the lit tab as a rounded pill, labels always shown, safe-area padding), with buttons instead of links because the app keeps its place in state.
// The same four for a tech and for Ryan, places only: My day, Schedule, Customers, More; create is the header's "+". The app hides the bar inside a visit, where the ActionBar is.

export type AppTab = "day" | "schedule" | "customers" | "more"

const TABS = [
  { id: "day", label: "My day", icon: Sun },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
  { id: "customers", label: "Customers", icon: Users },
  { id: "more", label: "More", icon: Ellipsis },
] as const

export interface AppTabBarProps {
  current: AppTab
  onTab?: (tab: AppTab) => void
  /** kept so a screen can pass it; the field shows no unread dot until the inbox is approved */
  unread?: boolean
  /** the landmark's name; "Main" unless two bars share a page */
  label?: string
  className?: string
}

export function AppTabBar({ current, onTab, label = "Main", className }: AppTabBarProps) {
  return (
    <nav aria-label={label} data-slot="app-tabbar" className={cn("border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground", className)}>
      <ul className="mx-auto grid w-full max-w-lg grid-cols-4">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = id === current
          return (
            <li key={id}>
              <button type="button" aria-current={active ? "page" : undefined} onClick={() => onTab?.(id)} className={cn("flex min-h-12 w-full cursor-pointer flex-col items-center gap-0.5 pt-1.5 pb-1.5 type-admin-dense font-medium leading-tight outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring", active ? "text-sidebar-primary-foreground" : "text-sidebar-foreground/80")}>
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-sidebar-primary")}>
                  <Icon className="size-5" aria-hidden />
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
