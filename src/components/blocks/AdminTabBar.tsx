"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"
import type { AdminSection } from "./AdminShell"
import { TAB_ITEMS, mineItems, type NavItem } from "./admin-nav"
import { MoreMenu, type MoreExtra } from "./MoreMenu"

// The phone's bottom bar (docs/plans/2026-11-18-admin-holistic-design.md, section 4): Home, Schedule, Customers, Jobs and More, five tabs with their
// labels at 375px, in the rail's order (`TAB_ITEMS`; the reason for these four is beside it). More is a bordered, labelled button (`MoreMenu`) opening a sheet with the rest of the rail; Sign out is in the account menu. The bar pads
// for `env(safe-area-inset-bottom)`, which the admin root layout enables with `viewport.viewportFit = "cover"`.

export interface AdminTabBarProps {
  current: AdminSection
  /** a screen that has Requests: More holds it, with the count on the button */
  requests?: { count: number }
  /** a screen that has Quotes: More holds it too, with the count on its own row */
  quotes?: { count: number }
  /** a screen that has Invoices: More holds it after Quotes */
  invoices?: { count: number }
  /** a person who takes visits: the bar leads with My day and My week */
  mine?: boolean
  /** a prototype that keeps its place in state (the field app in Storybook) takes the press instead of the link */
  onNavigate?: (id: AdminSection) => void
  /** a tech: More leaves out Reports and Settings */
  tech?: boolean
  moreExtras?: MoreExtra[]
  /** the bar's own tabs (the field app's three); More holds the rest */
  tabs?: readonly NavItem[]
  without?: readonly AdminSection[]
  /** false: no More button (a tech's two places) */
  more?: boolean
  /** a count on a tab */
  counts?: Partial<Record<AdminSection, number>>
  /** what the Search tab opens (the shell's one search) */
  onSearch?: () => void
  /** who is signed in and Sign out, at the foot of More */
  account?: { name: string; onSignOut?: () => void | Promise<void> }
}

const TAB = "flex w-full flex-col items-center gap-0.5 pb-1.5 pt-1.5 type-admin-dense font-medium leading-tight outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"

function Tab({ active, children, icon }: { active: boolean; children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <>
      <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-sidebar-primary")}>{icon}</span>
      {children}
    </>
  )
}

export function AdminTabBar({ current, requests, quotes, invoices, mine, onNavigate, tech, moreExtras, tabs, without, account, more = true, counts = {}, onSearch }: AdminTabBarProps) {
  const items = tabs ?? (mine ? mineItems() : TAB_ITEMS)
  const tone = (active: boolean) => (active ? "text-sidebar-primary-foreground" : "text-sidebar-foreground/80")
  return (
    <nav aria-label="Main" data-slot="admin-tabbar" className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground md:hidden">
      <ul className={cn("grid", ["grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4", "grid-cols-5"][items.length + (more ? 1 : 0) - 1])}>
        {items.map(({ id, label, href, icon: Icon }) => {
          const active = tabs ? id === current : !mine || id !== "home" ? id === current : false
          return (
            <li key={label}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cn(TAB, tone(active))} onClick={id === "search" && onSearch ? (e) => (e.preventDefault(), onSearch()) : onNavigate ? (e) => (e.preventDefault(), onNavigate(id)) : undefined}>
                <Tab active={active} icon={<span className="relative"><Icon className="size-5" aria-hidden />{(counts[id] ?? 0) > 0 && <span data-slot="tab-count" className="absolute -right-3 -top-2 inline-flex min-w-4 items-center justify-center rounded-full bg-cream px-1 type-admin-dense font-semibold text-navy tabular-nums"><span className="sr-only">{`${counts[id]} waiting`}</span><span aria-hidden>{counts[id]}</span></span>}</span>}>
                  {label}
                </Tab>
              </Link>
            </li>
          )
        })}
        {more && (
          <li>
            <MoreMenu current={current} requests={requests} quotes={quotes} invoices={invoices} onNavigate={onNavigate} tech={tech} extras={moreExtras} tabIds={tabs?.map((t) => t.id)} without={without} account={account} />
          </li>
        )}
      </ul>
    </nav>
  )
}
