"use client"

import { useMemo, useState, type ReactNode } from "react"
import Image from "next/image"
import { Plus, Search, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { AdminBarContext } from "../admin-bar"
import { AdminAccountMenu } from "../AdminAccountMenu"
import { CommandSearch, type CommandSearchProps } from "../CommandSearch"
import { ToastProvider } from "../Toast"
import { UndoToastProvider } from "../UndoToast"
import { FieldTabBar } from "./FieldTabBar"
import type { FieldRole, FieldTabId } from "./field-tabs"

// The phone app's one frame (Dec 2 2026, step 3 of the build): never the office's desktop rail, and never wider than a phone (a column of at most 430 px, centred, on any viewport). A header on every screen with search and "+" for both roles (a tech
// also has his account there; Ryan's is in More), the screen between, and the one tab bar from `fieldTabSpec`. A root screen's title portals into the header (the office's PageHeader does it too), a drill-in screen draws its own crumb and the header
// shows the mark. `more` is Ryan's More sheet: the office lists that are not daily, each with its own count, and who is signed in.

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
  onTab: (id: FieldTabId) => void
  /** open rows waiting on this person (the one count in the bar) */
  needs?: number
  onCreate: () => void
  search: Pick<CommandSearchProps, "onSearch" | "onOpen" | "action" | "order" | "defaultQuery"> & { defaultOpen?: boolean }
  user: { name: string; initials: string }
  /** Ryan's More: the rows, and who is signed in with Sign out */
  more?: { rows: FieldMoreRow[]; onSignOut?: () => void | Promise<void> }
  /** a tech's account menu rows (Notifications) */
  accountExtras?: FieldMoreRow[]
  children: ReactNode
}

const ICON_BUTTON = "shrink-0 text-navy"

export function FieldAppFrame({ role, tab, onTab, needs, onCreate, search, user, more, accountExtras, children }: FieldAppFrameProps) {
  const [titleSlot, setTitleSlot] = useState<HTMLElement | null>(null)
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null)
  const [controlsSlot, setControlsSlot] = useState<HTMLElement | null>(null)
  const [searching, setSearching] = useState(search.defaultOpen ?? false)
  const [moreOpen, setMoreOpen] = useState(false)
  const bar = useMemo(() => ({ mode: "bar" as const, title: titleSlot, actions: actionsSlot, primary: null, ownCreate: true, controls: controlsSlot }), [titleSlot, actionsSlot, controlsSlot])
  return (
    <div data-slot="field-app" className="mx-auto min-h-dvh w-full max-w-[430px] bg-cream text-foreground shadow-[0_0_0_1px_var(--border)] [--admin-tabbar-h:calc(3.5rem+env(safe-area-inset-bottom))]">
      <header data-slot="field-app-header" className="sticky top-0 z-30 border-b border-border bg-cream">
        <div className="flex min-h-16 items-center gap-2 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-2">
        <div ref={setTitleSlot} data-slot="field-app-title" className="peer flex min-w-0 flex-1 flex-col justify-center py-1 empty:hidden" />
        <Image src="/images/logo-badge.png" alt="Trailhead" width={51} height={36} className="hidden h-9 w-auto shrink-0 peer-empty:block" />
        <div className="hidden flex-1 peer-empty:block" />
        <div ref={setActionsSlot} data-slot="field-app-actions" className="flex shrink-0 items-center gap-2 empty:hidden" />
        <Button type="button" variant="outline" size="touch-icon" aria-label="Search" onClick={() => setSearching(true)} className={ICON_BUTTON}>
          <Search className="size-5" aria-hidden />
        </Button>
        <Button type="button" variant="outline" size="touch-icon" aria-label="Create" onClick={onCreate} className={ICON_BUTTON}>
          <Plus className="size-5" aria-hidden />
        </Button>
        {role === "tech" && <AdminAccountMenu user={user} compact extras={accountExtras} />}
        </div>
        <div ref={setControlsSlot} data-slot="field-app-controls" className="px-4 empty:hidden" />
      </header>
      <AdminBarContext.Provider value={bar}>
        <UndoToastProvider>
          <ToastProvider>
            <div id="admin-main" tabIndex={-1} className="w-full px-4 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] outline-none [&_.truncate]:overflow-visible [&_.truncate]:whitespace-normal [&_.truncate]:text-clip">
              {children}
            </div>
          </ToastProvider>
        </UndoToastProvider>
      </AdminBarContext.Provider>
      <FieldTabBar role={role} active={moreOpen ? "more" : tab} needs={needs} onSelect={(id) => (id === "more" ? setMoreOpen(true) : onTab(id))} />
      {more && (
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetContent side="bottom" data-slot="more-sheet" className="mx-auto max-w-[430px] gap-0 rounded-t-lg pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <SheetHeader className="px-4 pt-4 pb-2">
              <SheetTitle className="type-admin-card text-navy">More</SheetTitle>
              <SheetDescription className="sr-only">The lists that are not daily, and who is signed in.</SheetDescription>
            </SheetHeader>
            <ul className="flex flex-col px-2">
              {more.rows.map(({ id, label, icon: Icon, count = 0, onSelect }) => (
                <li key={id}>
                  <button type="button" onClick={() => (setMoreOpen(false), onSelect())} className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left type-admin-body text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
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
              <span className="min-w-0 truncate type-admin-body text-muted-foreground">{user.name}</span>
              <button type="button" onClick={() => (setMoreOpen(false), void more.onSignOut?.())} className="flex min-h-12 shrink-0 cursor-pointer items-center rounded-lg px-3 type-admin-label text-navy outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
                Sign out
              </button>
            </div>
          </SheetContent>
        </Sheet>
      )}
      <CommandSearch open={searching} onOpenChange={setSearching} onSearch={search.onSearch} onOpen={search.onOpen} action={search.action} order={search.order} defaultQuery={search.defaultQuery} />
    </div>
  )
}
