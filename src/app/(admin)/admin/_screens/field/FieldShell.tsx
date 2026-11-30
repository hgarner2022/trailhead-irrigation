"use client"

import type { ReactNode } from "react"
import { CalendarDays, ChevronLeft, LayoutDashboard } from "lucide-react"
import { cn } from "@/lib/utils"

// The frame of every field screen (docs/DESIGN.md, "Field view"): one calm column, centred and at most 32rem wide at any width, on the cream
// canvas. The header is the screen's title in the display face and one line under it; at its right is the ONE quiet place kept for the sync line
// that the offline outbox will bring (`status`, empty today: nothing is drawn there yet). The screen's one primary is pinned at the bottom in
// `footer`, full width, above the bar when there is one. A drill-in screen (At the visit, Paid?) has a "‹" back to Today and no bar.

export type FieldTab = "home" | "schedule"

export interface FieldShellProps {
  title: string
  /** one line under the title: the date, or the customer and the service */
  line?: ReactNode
  /** the quiet place for a future sync line ("saved on phone", "sent"); nothing yet */
  status?: ReactNode
  /** a drill-in screen: the "‹" back, with its words */
  back?: { label: string; onBack: () => void }
  /** pills or a short state beside the title */
  badge?: ReactNode
  /** the pinned bottom: the screen's one primary and at most one secondary */
  footer?: ReactNode
  /** the tech's bottom bar, on My day and the week only */
  tab?: FieldTab
  onTab?: (tab: FieldTab) => void
  children: ReactNode
}

const COLUMN = "mx-auto w-full max-w-lg px-4"

const TABS: { id: FieldTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "home", label: "Home", icon: LayoutDashboard },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
]

/** The tech's bottom bar: Home (their day) and Schedule (their next days). Nothing else is for the field. */
export function FieldTabBar({ current, onTab }: { current: FieldTab; onTab?: (tab: FieldTab) => void }) {
  return (
    <nav aria-label="Main" data-slot="field-tabbar" className="border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground">
      <ul className={cn(COLUMN, "grid grid-cols-2 gap-4")}>
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = id === current
          return (
            <li key={id}>
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onTab?.(id)}
                className={cn("flex h-16 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg text-base font-medium outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring", active ? "text-sidebar-primary-foreground" : "text-sidebar-foreground/85")}
              >
                <span className={cn("flex h-7 w-14 items-center justify-center rounded-full", active && "bg-sidebar-primary")}>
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

export function FieldShell({ title, line, status, back, badge, footer, tab, onTab, children }: FieldShellProps) {
  const bottom = footer ? (tab ? "pb-64" : "pb-44") : tab ? "pb-28" : "pb-8"
  return (
    <div data-slot="field-shell" className="min-h-dvh bg-cream text-foreground">
      <header className={cn(COLUMN, "pt-4")}>
        {back && (
          <button type="button" onClick={back.onBack} className="-ml-2 mb-1 flex h-14 cursor-pointer items-center gap-1 rounded-lg px-2 text-base font-medium text-navy outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronLeft className="size-5" aria-hidden />
            {back.label}
          </button>
        )}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="type-title text-navy [overflow-wrap:anywhere]">{title}</h1>
            {line && <p className="mt-1 text-lg text-foreground">{line}</p>}
          </div>
          <div data-slot="field-status" className="shrink-0 pt-2 type-meta text-muted-foreground empty:hidden">
            {status}
          </div>
        </div>
        {badge && <div className="mt-2 flex flex-wrap gap-2">{badge}</div>}
      </header>
      <main className={cn(COLUMN, "flex flex-col gap-6 pt-5", bottom)}>{children}</main>
      {(footer || tab) && (
        <div className="fixed inset-x-0 bottom-0 z-40">
          {footer && (
            <div data-slot="field-footer" className={cn("border-t border-border bg-background pt-4", tab ? "pb-4" : "pb-[calc(env(safe-area-inset-bottom)+1rem)]")}>
              <div className={cn(COLUMN, "flex flex-col gap-4")}>{footer}</div>
            </div>
          )}
          {tab && <FieldTabBar current={tab} onTab={onTab} />}
        </div>
      )}
    </div>
  )
}
