"use client"

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { MessageSquare, Plus, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { openRecordInAddress } from "@/lib/admin/record-url"
import type { SearchHit } from "@/lib/admin/search-hit"
import { AdminBarContext } from "./admin-bar"
import { railItems, type NavItem } from "./admin-nav"
import { sectionOf } from "./admin-section"
import { AdminTabBar } from "./AdminTabBar"
import type { MoreExtra } from "./MoreMenu"
import { useMedia } from "./use-media"
import { CommandSearch, type CommandSearchProps } from "./CommandSearch"
import { ToastProvider } from "./Toast"
import { MessagesButton } from "./MessagesButton"
import { MessagesProvider, type MessageActions } from "./messages-context"
import { UndoToastProvider } from "./UndoToast"
import { AdminAccountMenu } from "./AdminAccountMenu"
import { TopBar } from "./TopBar"

// The frame every admin screen sits in (docs/DESIGN.md, Spacing): the navy
// rail on a laptop, collapsed to icons under 1024px, and a bottom tab bar
// instead of the rail under 768px. The screen itself is the children, in one
// cream column of at most 1280px. One tree serves every width: the rail and
// the tab bar come and go with the breakpoint but the inset around the
// children stays mounted, so a resize never resets the screen. The links are
// next/link (plain anchors in the catalog). The switcher slot above
// the items stays empty until a second branch exists. The top bar is `TopBar`: Search, and on a phone the account's initials; on a laptop the account menu (`AdminAccountMenu`) is the rail's footer, bottom left, opening upward; Sign out is in that menu and not in More. `onSignOut` is a server action in the
// layout, and does nothing in the catalog. The bottom bar (`AdminTabBar`) is Home, Schedule, Customers, Jobs and More (a sheet with the rest), and pads for
// `env(safe-area-inset-bottom)`, which the admin root layout enables with `viewport.viewportFit = "cover"`. Cmd or Ctrl+K and the Search
// button open `CommandSearch` when `onSearch` is given; a hit opens in place on a screen with a record host and on its own page elsewhere.

// in the rail's one order (`NAV` in admin-nav.ts)
// "messages" is the field app's tab (its conversations); it is not a page of the rail
export type AdminSection = "home" | "schedule" | "customers" | "requests" | "quotes" | "jobs" | "invoices" | "reports" | "settings" | "messages" | "search"

export interface AdminShellProps {
  current: AdminSection
  user: { initials: string; name: string }
  /** the organization switcher; nothing renders when undefined */
  switcher?: ReactNode
  /** signs the person out; the sign-out button does nothing without it (the catalog) */
  onSignOut?: () => void | Promise<void>
  /** Cmd or Ctrl+K and the Search button: finds customers, jobs and days by name, street, phone or pass number; the search is off without it (the catalog) */
  onSearch?: (query: string) => Promise<SearchHit[]>
  /** the account menu's optional rows; a row with no address is not drawn */
  profileHref?: string
  helpHref?: string
  /** set when the signed-in email is also a customer's: Open as customer */
  customerHref?: string
  /** a screen that has Requests: the rail gets the item, in its place after Customers, with this count of new requests (none shown at 0), and a phone's More holds it first with the count on its button */
  requests?: { count: number }
  /** a screen that has Quotes: the rail gets the item, after Requests, with this count of quotes still waiting for an answer (none shown at 0), and a phone's More holds it after Requests */
  quotes?: { count: number }
  /** a screen that has Invoices: the rail gets the item, after Jobs, with this count of invoices past due (none shown at 0), and a phone's More holds it after Quotes */
  invoices?: { count: number }
  /** the signed-in person takes visits (a schedule label): a phone's bar is the same with My day in Home's place */
  mine?: boolean
  /** a prototype that keeps its place in state (the field app in Storybook) takes the bar's presses instead of the links */
  onNavigate?: (id: AdminSection) => void
  /** the signed-in person is a tech (docs/ROLES.md): the rail and the phone's More leave out Reports and Settings */
  tech?: boolean
  /** a prototype that keeps its place in state takes a search hit instead of the address */
  onOpenHit?: (hit: SearchHit) => void
  /** the phone bar's own tabs in place of Home, Schedule, Customers, Jobs (the field app: My day, Schedule, Messages); More then holds every other page of the rail */
  tabs?: readonly NavItem[]
  /** the phone's bar has no More (the field app for a tech: two places and nothing else) */
  noMore?: boolean
  /** a count on a tab of the bar (the field app's Inbox) */
  tabCounts?: Partial<Record<AdminSection, number>>
  /** pages this shell does not have at all, in the rail and in More (the field app has no Reports or Settings: they are the desktop admin's) */
  without?: readonly AdminSection[]
  /** the phone's More ends with who is signed in and Sign out, and the top bar draws no account button */
  accountInMore?: boolean
  /** rows after the rail's own in a phone's More (the field app's Notifications) */
  moreExtras?: MoreExtra[]
  /** ONE create control in the top bar, on every screen (the field app's "+": Book a job, Send a quote, New customer); a page's own primary is then not drawn */
  create?: { label: string; onClick: () => void }
  /** Messages in the top bar, next to Search (Jobber's web app): the count of conversations waiting for a reply, and what opens the drawer; not drawn on a phone, where the team app has its own Messages tab */
  messages?: { count: number; onOpen: () => void } | { actions: MessageActions; unread: number; readOnly?: boolean }
  /** one action under the search results (the field's "New customer": find or add a customer) */
  searchAction?: { label: string; onSelect: () => void }
  /** the search box starts open (a story that shows Cmd+K without a script) */
  defaultSearchOpen?: boolean
  /** what the open box starts with, so a story shows the results of a search without a script */
  defaultSearchQuery?: string
  /** the order of the search's groups (the field app); the rail's order when left out */
  searchOrder?: CommandSearchProps["order"]
  /* the live variant of `messages` (`actions`) is the admin's shared inbox: the icon, its unread badge and the docked drawer (docs/plans/2026-12-04-two-way-texting-backend.md); the other is the prototypes' own drawer */
  /** whether the rail starts expanded on a laptop; under 1024px it starts collapsed either way */
  defaultOpen?: boolean
  children: ReactNode
}

// 15rem rail (240px); the bar and the content share the 16px phone and 24px laptop gutters.
const RAIL_WIDTH = { "--sidebar-width": "15rem", "--sidebar-width-icon": "3.5rem" } as CSSProperties
const GUTTER = "px-4 md:px-6"
// On a phone the tab bar (58px, plus the safe area) sits over the bottom of the page: a record page pins its action bar above it by this height.
const PHONE_STYLE = { ...RAIL_WIDTH, "--admin-tabbar-h": "calc(3.625rem + env(safe-area-inset-bottom))" } as CSSProperties
// The rail's mark: the badge trimmed of its transparent margin (240 by 179), shown at 40px on a cream tile so it keeps its colours on the navy.
const MARK = "/images/logo-badge-trim.png"

/** The quiet Search button in the top bar: the same box Cmd or Ctrl+K opens, for anyone without the keys. */
function SearchButton({ onClick, className, iconOnly = false }: { onClick: () => void; className?: string; iconOnly?: boolean }) {
  return (
    <Button type="button" variant="outline" size={iconOnly ? "touch-icon" : "touch"} aria-label="Search" onClick={onClick} className={cn("shrink-0 text-muted-foreground", className)}>
      <Search className="size-4" aria-hidden />
      {!iconOnly && (
        <>
          <span>Search</span>
          <kbd className="ml-1 hidden rounded border border-border px-1 type-admin-dense lg:inline">⌘K</kbd>
        </>
      )}
    </Button>
  )
}

/** The Messages icon in the top bar with the count of conversations that wait for a reply (a red dot's number, as the phone's Messages tab counts them). */
function ProtoMessagesButton({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <Button type="button" variant="outline" size="touch-icon" aria-label={count > 0 ? `Messages, ${count} unread` : "Messages"} onClick={onOpen} className="relative shrink-0 text-navy">
      <MessageSquare className="size-4" aria-hidden />
      {count > 0 && (
        <span data-slot="messages-count" aria-hidden className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 type-admin-dense font-semibold leading-5 text-white tabular-nums">
          {count}
        </span>
      )}
    </Button>
  )
}

type RailAccount = Pick<AdminShellProps, "user" | "profileHref" | "helpHref" | "customerHref" | "onSignOut">

/** The count beside a nav label (new requests, quotes waiting): a quiet cream chip, never a status colour. */
export function CountBadge({ count, className, word = "new" }: { count: number; className?: string; word?: string }) {
  if (count <= 0) return null
  return (
    <span data-slot="nav-count" className={cn("ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-cream px-1.5 type-admin-dense font-semibold leading-5 text-navy tabular-nums group-data-[collapsible=icon]:hidden", className)}>
      <span className="sr-only">{`${count} ${word}`}</span>
      <span aria-hidden>{count}</span>
    </span>
  )
}

function Rail({ current, switcher, user, profileHref, helpHref, customerHref, onSignOut, requests, quotes, invoices, tech, without }: Pick<AdminShellProps, "current" | "switcher" | "requests" | "quotes" | "invoices" | "tech" | "without"> & RailAccount) {
  return (
    <Sidebar collapsible="icon" className="motion-reduce:transition-none">
      {/* The brand lockup (Hannah, Nov 20 2026): the 40px mark and two lines, on the nav icons' inset (measured: the icons sit 16px from the rail's edge, the header's 8px plus 8px), 20px above and
          below, a hairline under it; collapsed, the mark alone, centred. */}
      <SidebarHeader className="border-b border-sidebar-border py-5">
        <div className="flex h-10 items-center gap-3 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-cream">
            <Image src={MARK} alt="Trailhead Lawn & Irrigation" width={240} height={179} className="h-auto w-8" />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5 group-data-[collapsible=icon]:hidden">
            <span className="truncate font-display text-lg leading-none font-semibold text-sidebar-foreground">Trailhead</span>
            <span className="truncate type-admin-dense leading-none text-sidebar-muted">Lawn &amp; Irrigation</span>
          </span>
        </div>
        {switcher !== undefined && (
          <div data-slot="admin-switcher" className="pt-1 group-data-[collapsible=icon]:hidden">
            {switcher}
          </div>
        )}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="group-data-[collapsible=icon]:items-center">
              {railItems({ requests: Boolean(requests), quotes: Boolean(quotes), invoices: Boolean(invoices), tech, without }).map(({ id, label, href, icon: Icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton asChild isActive={id === current} tooltip={label}>
                    <Link href={href} aria-current={id === current ? "page" : undefined}>
                      <Icon />
                      <span>{label}</span>
                      {id === "requests" && requests && <CountBadge count={requests.count} />}
                      {id === "quotes" && quotes && <CountBadge count={quotes.count} word="waiting" />}
                      {id === "invoices" && invoices && <CountBadge count={invoices.count} word="past due" />}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {/* the account menu, bottom left of the rail (Hannah, Nov 20 2026): avatar and name, the avatar alone when collapsed, the menu opening upward */}
      <SidebarFooter className="border-t border-sidebar-border">
        <AdminAccountMenu placement="rail" user={user} profileHref={profileHref} helpHref={helpHref} customerHref={customerHref} onSignOut={onSignOut} />
      </SidebarFooter>
    </Sidebar>
  )
}

export function AdminShell({ current: initial, user, switcher, onSignOut, onSearch, profileHref, helpHref, customerHref, requests, quotes, invoices, mine = false, onNavigate, tech, onOpenHit, searchAction, create, messages, moreExtras, tabs, without, accountInMore, noMore, tabCounts, defaultSearchOpen = false, defaultSearchQuery, searchOrder, defaultOpen = true, children }: AdminShellProps) {
  // The rail follows the address, not the server's first render: the layout stays mounted while the reader moves between
  // pages, so a section chosen once on the server would stay lit (Home on every page). Outside the app, in the catalog, `current` is used.
  const pathname = usePathname()
  const current = pathname?.startsWith("/admin") ? sectionOf(pathname) : initial
  const router = useRouter()
  const phone = useMedia("(max-width: 767px)")
  const [searching, setSearching] = useState(defaultSearchOpen)
  // Cmd or Ctrl+K opens the search from anywhere in the admin.
  useEffect(() => {
    if (!onSearch) return
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setSearching(true)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onSearch])
  // A screen that holds records opens the hit in its panel, in place; Reports and Settings have no panel, so they go to the record's own page.
  const openHit = useCallback(
    (hit: SearchHit) => {
      // "See all N" goes to the full list; a record opens in place
      if (hit.seeAll || hit.kind === "request" || hit.kind === "quote" || hit.kind === "invoice") router.push(hit.href)
      else if (document.querySelector("[data-record-host]")) openRecordInAddress({ key: hit.kind, id: hit.id }, { fresh: true })
      else router.push(hit.href)
    },
    [router],
  )
  // The badge follows the server's count (the layout re-reads it after every action) and the drawer's own reads in between.
  const liveMessages = messages && "actions" in messages ? messages : undefined
  const protoMessages = messages && !("actions" in messages) ? messages : undefined
  const [unread, setUnread] = useState(liveMessages?.unread ?? 0)
  const [seenUnread, setSeenUnread] = useState(liveMessages?.unread ?? 0)
  if ((liveMessages?.unread ?? 0) !== seenUnread) {
    setSeenUnread(liveMessages?.unread ?? 0)
    setUnread(liveMessages?.unread ?? 0)
  }
  const messagesValue = useMemo(() => (liveMessages ? { actions: liveMessages.actions, unread, setUnread, readOnly: Boolean(liveMessages.readOnly) } : null), [liveMessages, unread])
  // The drawer is the address's `?messages=1`; Reports and Settings have no record host, so the icon goes to Home with it open.
  const openMessages = useCallback(() => {
    if (document.querySelector("[data-record-host]")) openRecordInAddress({ key: "messages", id: "1" }, { fresh: true })
    else router.push("/admin?messages=1")
  }, [router])
  const belowLg = useMedia("(max-width: 1023px)")
  // Until the trigger is used the rail follows the width: icons under 1024px, the default above. A toggle is kept across resizes.
  const [choice, setChoice] = useState<boolean | null>(null)
  const open = choice ?? (belowLg ? false : defaultOpen)
  // The bar's two slots, held in state so PageHeader renders into them once they mount.
  const [titleSlot, setTitleSlot] = useState<HTMLElement | null>(null)
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null)
  const [primarySlot, setPrimarySlot] = useState<HTMLElement | null>(null)
  const ownCreate = Boolean(create)
  const bar = useMemo(() => ({ mode: phone ? ("inline" as const) : ("bar" as const), title: titleSlot, actions: actionsSlot, primary: primarySlot, ownCreate }), [phone, titleSlot, actionsSlot, primarySlot, ownCreate])
  return (
    <MessagesProvider value={messagesValue}>
    <SidebarProvider data-slot="admin-shell" data-phone={phone || undefined} open={open} onOpenChange={setChoice} style={phone ? PHONE_STYLE : RAIL_WIDTH}>
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-navy focus:shadow-lg focus:ring-2 focus:ring-ring">Skip to content</a>
      {phone ? null : <Rail current={current} tech={tech} without={without} switcher={switcher} requests={requests} quotes={quotes} invoices={invoices} user={user} profileHref={profileHref} helpHref={helpHref} customerHref={customerHref} onSignOut={onSignOut} />}
      <SidebarInset className="min-h-svh min-w-0 bg-cream">
        <TopBar
          phone={phone}
          leading={<SidebarTrigger className="-ml-2 shrink-0 text-navy" />}
          titleRef={setTitleSlot}
          actionsRef={setActionsSlot}
          primaryRef={setPrimarySlot}
          switcher={switcher}
          search={
            <>
              {create && (
                <Button type="button" variant="outline" size="touch-icon" aria-label={create.label} onClick={create.onClick} className="shrink-0 text-navy">
                  <Plus className="size-5" aria-hidden />
                </Button>
              )}
              {liveMessages ? <MessagesButton unread={unread} onClick={openMessages} /> : protoMessages && !phone && <ProtoMessagesButton {...protoMessages} />}
              {/* ONE search: when the phone's bar has a Search place, the top bar draws no second button */}
              {onSearch && !(phone && tabs?.some((t) => t.id === "search")) ? <SearchButton onClick={() => setSearching(true)} iconOnly={phone} /> : null}
            </>
          }
          account={phone && !accountInMore ? <AdminAccountMenu user={user} compact profileHref={profileHref} helpHref={helpHref} customerHref={customerHref} onSignOut={onSignOut} /> : undefined}
        />
        <div id="admin-main" tabIndex={-1} className={cn(GUTTER, "outline-none w-full max-w-7xl pt-4 md:pt-6", phone ? "pb-[calc(5rem+env(safe-area-inset-bottom))]" : "pb-8")}>
          <AdminBarContext.Provider value={bar}>
            <UndoToastProvider><ToastProvider>{children}</ToastProvider></UndoToastProvider>
          </AdminBarContext.Provider>
        </div>
      </SidebarInset>
      {phone && <AdminTabBar current={current} requests={requests} quotes={quotes} invoices={invoices} mine={mine} onNavigate={onNavigate} tech={tech} moreExtras={moreExtras} tabs={tabs} more={!noMore} counts={tabCounts} onSearch={onSearch ? () => setSearching(true) : undefined} without={without} account={accountInMore ? { name: user.name, onSignOut } : undefined} />}
      {onSearch && <CommandSearch open={searching} onOpenChange={setSearching} onSearch={onSearch} onOpen={onOpenHit ?? openHit} action={searchAction} defaultQuery={defaultSearchQuery} order={searchOrder} />}
    </SidebarProvider>
    </MessagesProvider>
  )
}
