"use client"

import { CalendarDays, Ellipsis, Sun, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// The app's tab bar (docs/plans/2026-12-01-field-app-design.md, section 1): the same four for a tech and for Ryan, as Apple's tab bar is for places and never for actions (HIG; the app-design-system research, 1.1): My day (the field
// door, task first), Schedule (the week; Ryan's has the person picker), Customers, and More (Jobs, Quotes, Invoices, Inbox, Search, and for an admin Reports and Settings). Create is a "+" at the right of the header on
// every root screen (HeaderButtons), not a tab. 56 high, labels always shown, safe-area padding at the bottom. The app hides the bar inside a visit, where the ActionBar is.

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
  /** a dot on More when the inbox has something unread */
  unread?: boolean
  /** the landmark's name; "Main" unless two bars share a page */
  label?: string
  className?: string
}

export function AppTabBar({ current, onTab, unread, label = "Main", className }: AppTabBarProps) {
  const tab = ({ id, label, icon: Icon }: { id: AppTab; label: string; icon: typeof Sun }) => {
    const active = id === current
    return (
      <li key={id} className="flex-1">
        <button type="button" aria-current={active ? "page" : undefined} onClick={() => onTab?.(id)} className={cn("relative flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg type-field-caption normal-case tracking-normal", FIELD_FOCUS, active ? "text-navy" : "text-foreground")}>
          <Icon className={cn("size-6", active && "stroke-[2.5]")} aria-hidden />
          {label}
          {id === "more" && unread && <span aria-label="Unread" className="absolute top-1.5 right-[28%] size-2.5 rounded-full bg-primary" />}
        </button>
      </li>
    )
  }
  return (
    <nav aria-label={label} data-slot="app-tabbar" className={cn("border-t border-border bg-background pb-[env(safe-area-inset-bottom)]", className)}>
      <ul className="mx-auto flex w-full max-w-lg items-center px-2">
        {TABS.map(tab)}
      </ul>
    </nav>
  )
}
