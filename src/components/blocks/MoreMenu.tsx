"use client"

import { useState } from "react"
import Link from "next/link"
import { Ellipsis, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import type { AdminSection } from "./AdminShell"
import { moreItems } from "./admin-nav"

// The phone's More (docs/plans/2026-11-19-navigation-design.md, Hannah's answer 3; a full sheet since Nov 25 2026): a bordered, labelled button
// in the bottom bar's fifth place so it reads as a button. It opens a sheet from the bottom, the full width of the phone, that lists the rest of
// the rail in the rail's order (Requests, Quotes, Invoices, Reports, Settings), each a 48px row with its icon and its count. Sign out is not
// here, it is in the account menu. The button is lit while one of the sheet's screens is the screen.

export interface MoreMenuProps {
  current: AdminSection
  className?: string
  requests?: { count: number }
  quotes?: { count: number }
  invoices?: { count: number }
  /** a prototype that keeps its place in state takes the press instead of the link */
  onNavigate?: (id: AdminSection) => void
  /** a tech: Reports and Settings are not in the sheet */
  tech?: boolean
  /** rows after the rail's own (the field app's Notifications: one person's own settings, not an admin page) */
  extras?: MoreExtra[]
  /** the bar's own tabs when they are not the office's four: More holds every other page */
  tabIds?: readonly AdminSection[]
  without?: readonly AdminSection[]
  /** who is signed in and Sign out, at the foot of the sheet (the field app, whose top bar has no account button) */
  account?: { name: string; onSignOut?: () => void | Promise<void> }
}

export interface MoreExtra {
  id: string
  label: string
  icon: LucideIcon
  onSelect: () => void
}

const COUNT_WORD: Partial<Record<AdminSection, string>> = { requests: "new", quotes: "waiting", invoices: "past due" }

export function MoreMenu({ current, className, requests, quotes, invoices, onNavigate, tech, extras = [], tabIds, without, account }: MoreMenuProps) {
  const [open, setOpen] = useState(false)
  const items = moreItems({ requests: Boolean(requests), quotes: Boolean(quotes), invoices: Boolean(invoices), tech, without }, tabIds)
  const counts: Partial<Record<AdminSection, number>> = { requests: requests?.count, quotes: quotes?.count, invoices: invoices?.count }
  const active = items.some((i) => i.id === current)
  return (
    <div data-slot="more-menu" className={cn("flex justify-center px-1 py-1.5", className)}>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            data-slot="admin-more"
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-(--control-touch) w-full flex-col items-center justify-center gap-0.5 rounded-lg border px-2 type-admin-dense font-medium leading-tight outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              active ? "border-sidebar-primary bg-sidebar-primary text-sidebar-primary-foreground" : "border-sidebar-foreground/50 text-sidebar-foreground",
            )}
          >
            <span className="relative">
              <Ellipsis className="size-5" aria-hidden />
              {requests && requests.count > 0 && (
                <span data-slot="more-count" className="absolute -right-3 -top-2 inline-flex min-w-4 items-center justify-center rounded-full bg-cream px-1 type-admin-dense font-semibold text-navy tabular-nums">
                  <span className="sr-only">{requests.count} new requests</span>
                  <span aria-hidden>{requests.count}</span>
                </span>
              )}
            </span>
            More
          </button>
        </SheetTrigger>
        <SheetContent side="bottom" data-slot="more-sheet" onOpenAutoFocus={(e) => (e.preventDefault(), (e.currentTarget as HTMLElement).focus())} tabIndex={-1} className="gap-0 rounded-t-lg pb-[calc(0.75rem+env(safe-area-inset-bottom))] outline-hidden">
          <SheetHeader className="px-4 pb-2 pt-4">
            <SheetTitle className="type-admin-card text-navy">More</SheetTitle>
            <SheetDescription className="sr-only">The rest of the admin&apos;s screens.</SheetDescription>
          </SheetHeader>
          <nav aria-label="More">
            <ul className="flex flex-col px-2">
              {items.map(({ id, label, href, icon: Icon }) => {
                const count = counts[id] ?? 0
                const here = id === current
                return (
                  <li key={id}>
                    <Link
                      href={href}
                      aria-current={here ? "page" : undefined}
                      onClick={(e) => (setOpen(false), onNavigate && (e.preventDefault(), onNavigate(id)))}
                      className={cn("flex min-h-(--control-lg) items-center gap-3 rounded-lg px-3 type-ui-body text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring", here && "bg-stone font-semibold text-navy")}
                    >
                      <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      {count > 0 && (
                        <span data-slot="nav-count" className="rounded-full bg-navy px-2 type-admin-dense font-semibold leading-5 text-white tabular-nums">
                          <span className="sr-only">{`${count} ${COUNT_WORD[id] ?? ""}`}</span>
                          <span aria-hidden>{count}</span>
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
              {extras.map(({ id, label, icon: Icon, onSelect }) => (
                <li key={id}>
                  <button type="button" onClick={() => (setOpen(false), onSelect())} className="flex min-h-(--control-lg) w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left type-ui-body text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                    <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {account && (
            <div data-slot="more-account" className="mx-4 mt-2 flex items-center justify-between gap-3 border-t border-border pt-2">
              <span className="min-w-0 truncate type-admin-body text-muted-foreground">{account.name}</span>
              <button type="button" onClick={() => (setOpen(false), void account.onSignOut?.())} className="flex min-h-(--control-lg) shrink-0 cursor-pointer items-center rounded-lg px-3 type-admin-label text-navy outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
                Sign out
              </button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
