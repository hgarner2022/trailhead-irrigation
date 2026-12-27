"use client"

import { useMemo, useState, type ReactNode } from "react"
import Image from "next/image"
import { Bell, Menu, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { AdminBarContext } from "../admin-bar"
import { ToastProvider } from "../Toast"
import { UndoToastProvider } from "../UndoToast"
import { FieldTabBar } from "./FieldTabBar"
import { FloatingCreate } from "./FloatingCreate"
import type { FieldRole, FieldTabId } from "./field-tabs"

// The phone app's one frame (Dec 2 2026, step 3 of the build; Jobber's navigation, Dec 3 2026): never the office's desktop rail, and never wider than a phone (a column of at most 430 px, centred, on any viewport). A header on every screen, the screen
// between, the one tab bar from `fieldTabSpec` (Home, Schedule, Search, Messages) and the round "+" above it. A root screen's title portals into the header (the office's PageHeader does it too), a drill-in screen draws its own crumb and the header
// shows the mark. Only Home's header has the two buttons: More at the left (who is signed in, Notifications, Sign out) and the Activity bell at the right with its count.

export interface FieldMoreRow {
  id: string
  label: string
  icon: LucideIcon
  count?: number
  onSelect: () => void
}

export interface FieldAppFrameProps {
  role: FieldRole
  /** the lit tab */
  tab: FieldTabId | null
  /** the screen IS Home (not a screen opened from it, like Activity): only then does the header have More and the bell; left out, it is whether Home is the lit tab */
  atHome?: boolean
  onTab: (id: FieldTabId) => void
  /** conversations waiting on this person (the one count in the bar) */
  messages?: number
  /** the round "+" at the bottom right; left out where a screen has its own bar of actions (the stop) */
  onCreate?: () => void
  /** Home's bell: what has happened since the person last looked */
  activity?: { count: number; onOpen: () => void }
  user: { name: string; initials: string }
  /** Home's More: the rows (Notifications), who is signed in and Sign out */
  more: { rows: FieldMoreRow[]; onSignOut?: () => void | Promise<void> }
  children: ReactNode
}

const ICON_BUTTON = "shrink-0 text-navy"

export function FieldAppFrame({ role, tab, atHome, onTab, messages, onCreate, activity, user, more, children }: FieldAppFrameProps) {
  const [titleSlot, setTitleSlot] = useState<HTMLElement | null>(null)
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null)
  const [controlsSlot, setControlsSlot] = useState<HTMLElement | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const bar = useMemo(() => ({ mode: "bar" as const, title: titleSlot, actions: actionsSlot, primary: null, ownCreate: true, field: true, controls: controlsSlot }), [titleSlot, actionsSlot, controlsSlot])
  const home = atHome ?? tab === "home"
  return (
    <div data-slot="field-app" data-role={role} className="mx-auto min-h-dvh w-full max-w-(--page-phone) bg-cream text-foreground shadow-[0_0_0_1px_var(--border)] [--admin-tabbar-h:calc(3.5rem+env(safe-area-inset-bottom))]">
      <header data-slot="field-app-header" className="sticky top-0 z-30 border-b border-border bg-cream">
        <div className="flex min-h-16 items-center gap-2 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-2">
          {home && (
            <Button type="button" variant="outline" size="icon" aria-label="More" onClick={() => setMoreOpen(true)} className={ICON_BUTTON}>
              <Menu className="size-5" aria-hidden />
            </Button>
          )}
          <div ref={setTitleSlot} data-slot="field-app-title" className="peer flex min-w-0 flex-1 flex-col justify-center py-1 empty:hidden" />
          <Image src="/images/logo-badge.png" alt="Trailhead" width={51} height={36} className="hidden h-9 w-auto shrink-0 peer-empty:block" />
          <div className="hidden flex-1 peer-empty:block" />
          <div ref={setActionsSlot} data-slot="field-app-actions" className="flex shrink-0 items-center gap-2 empty:hidden" />
          {home && activity && (
            <Button type="button" variant="outline" size="icon" aria-label={activity.count > 0 ? `Activity, ${activity.count} new` : "Activity"} onClick={activity.onOpen} className={cn(ICON_BUTTON, "relative")}>
              <Bell className="size-5" aria-hidden />
              {activity.count > 0 && (
                <span data-slot="activity-count" aria-hidden className="absolute -top-1.5 -right-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary-dark px-1 type-admin-dense font-semibold leading-5 text-white tabular-nums">
                  {activity.count}
                </span>
              )}
            </Button>
          )}
        </div>
        <div ref={setControlsSlot} data-slot="field-app-controls" className="px-4 empty:hidden" />
      </header>
      <AdminBarContext.Provider value={bar}>
        <UndoToastProvider>
          <ToastProvider>
            <div id="admin-main" tabIndex={-1} className={cn("w-full px-4 pt-2 outline-none [&_.truncate]:overflow-visible [&_.truncate]:whitespace-normal [&_.truncate]:text-clip", onCreate ? "pb-[calc(9rem+env(safe-area-inset-bottom))] has-[[data-slot=field-action-bar]]:pb-[calc(5rem+env(safe-area-inset-bottom))]" : "pb-[calc(5rem+env(safe-area-inset-bottom))]")}>
              {children}
            </div>
          </ToastProvider>
        </UndoToastProvider>
      </AdminBarContext.Provider>
      {/* the "+" sits in a reserved strip (the pinned bar's own height and look), so the list ends above it and no row's text or action is ever under it at any scroll position; a screen with its own pinned bar has the "+" in that bar's row instead */}
      {onCreate && <div aria-hidden data-slot="field-fab-strip" className="fixed inset-x-0 bottom-[var(--admin-tabbar-h)] z-30 mx-auto h-[4.5rem] max-w-(--page-phone) border-t border-border bg-background before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-cream before:via-cream/80 before:to-transparent [[data-slot=field-app]:has([data-slot=field-action-bar])_&]:hidden" />}
      {onCreate && <FloatingCreate onClick={onCreate} />}
      <FieldTabBar role={role} active={tab} messages={messages} onSelect={onTab} />
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" data-slot="more-sheet" tabIndex={-1} onOpenAutoFocus={(e) => (e.preventDefault(), (e.currentTarget as HTMLElement).focus())} className="mx-auto max-w-(--page-phone) gap-0 rounded-t-lg pb-[calc(0.75rem+env(safe-area-inset-bottom))] outline-hidden">
          <SheetHeader className="px-4 pt-4 pb-2">
            <SheetTitle className="type-admin-card text-navy">More</SheetTitle>
            <SheetDescription className="sr-only">Who is signed in, notification settings and Sign out.</SheetDescription>
          </SheetHeader>
          <ul className="flex flex-col px-2">
            {more.rows.map(({ id, label, icon: Icon, count = 0, onSelect }) => (
              <li key={id}>
                <button type="button" onClick={() => (setMoreOpen(false), onSelect())} className="flex min-h-(--control-lg) w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left type-admin-body text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                  <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {count > 0 && (
                    <span data-slot="nav-count" className="rounded-full bg-navy px-2 type-admin-dense font-semibold leading-5 text-white tabular-nums">
                      {count}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div data-slot="more-account" className="mx-4 mt-2 flex items-center justify-between gap-3 border-t border-border pt-2">
            <span className="flex min-w-0 items-center gap-3 type-admin-body text-muted-foreground">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy type-admin-dense font-semibold text-white">{user.initials}</span>
              <span className="min-w-0 truncate">{user.name}</span>
            </span>
            <button type="button" onClick={() => (setMoreOpen(false), void more.onSignOut?.())} className="flex min-h-(--control-lg) shrink-0 cursor-pointer items-center rounded-lg px-3 type-admin-label text-navy outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
              Sign out
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
