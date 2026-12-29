import type { ReactNode } from "react"
import Link from "next/link"
import { ChevronRight, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

// The band of key facts under a record page's header (docs/plans/2026-11-19-admin-page-layout-research.md, rule 3): one card of up to four
// cells, each a small icon in a cream circle at the left, then a small grey label over its value in the display face and one muted line
// under it, hairlines between the cells (a 1px gap over the border colour, so it holds at any width), two by two on a phone and four across
// from `lg`. It is the one large thing on the page after the title. A cell with `href` or `onClick` is a link to the thing it summarises (Hannah,
// Nov 19 2026): the pointer, a quiet chevron and an underline on hover and focus, 44px or taller; a cell with nothing to open ("Nothing unpaid", "No card") has neither and is not a link. The tone `alert` is for Past due and Failed only. Pure render, server component.

export interface SummaryItem {
  label: string
  value: ReactNode
  /** one muted line under the value: the time, the town, the money word */
  sub?: ReactNode
  tone?: "plain" | "alert"
  /** the line under the value stays on a phone too (a visit's time under its day); by default only an alert's does */
  subOnPhone?: boolean
  /** a lucide icon in a small cream circle at the left of the cell: Calendar, UserRound, MapPin, Receipt */
  icon?: LucideIcon
  /** the cell opens the thing it summarises: the next job, the invoice, the pass */
  href?: string
  /** or scrolls to a section, opens a card: a button, not a link */
  onClick?: () => void
}

// A band of three would leave one grey hairline-coloured slab at the end (an empty cell on a phone's second row, a fourth column on a laptop), so the band is as wide
// as it has cells: the last of an odd count takes the phone's whole second row, and a laptop gets as many columns as cells up to four.
const LG_COLS: Record<number, string> = { 1: "lg:grid-cols-1", 2: "lg:grid-cols-2", 3: "lg:grid-cols-3" }

/** The type roles of a cell: the office's by default; the customer's own on a customer screen (the account's visit page), where an office role never shows (visual audit, Dec 26 2026). */
const ROLES = {
  staff: { label: "type-admin-meta", value: "type-admin-card sm:type-heading", sub: "type-admin-body" },
  customer: { label: "type-meta", value: "type-option sm:type-heading", sub: "type-meta" },
} as const
type Audience = keyof typeof ROLES

export function SummaryBand({ items, audience = "staff", oneRow, className }: { items: readonly SummaryItem[]; audience?: Audience; /** five cells stay on one row from `lg` (the Quotes list) */ oneRow?: boolean; className?: string }) {
  const odd = items.length % 2 === 1
  return (
    <div data-slot="summary-band" role="group" aria-label="Summary" className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border shadow-sm", oneRow && items.length === 5 ? "lg:grid-cols-5" : (LG_COLS[items.length] ?? "lg:grid-cols-4"), className)}>
      {items.map((item, i) => (
        <Cell key={item.label} item={item} audience={audience} wide={odd && i === items.length - 1} />
      ))}
    </div>
  )
}

const CELL = "relative flex min-w-0 flex-col items-start gap-0.5 bg-card px-3 py-2.5 sm:flex-row sm:gap-3 sm:px-5 sm:py-4"
/** the last cell of an odd band, on a phone, takes the whole row */
const WIDE = "col-span-2 lg:col-span-1"
const TARGET = "group text-left transition-colors hover:bg-row-hover focus-visible:bg-row-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"

function Cell({ item, audience, wide }: { item: SummaryItem; audience: Audience; wide?: boolean }) {
  const { icon: Icon, href, onClick } = item
  const role = ROLES[audience]
  const body = (
    <>
      {Icon && (
        <span data-slot="summary-icon" aria-hidden className="hidden size-9 shrink-0 sm:flex items-center justify-center rounded-full border border-border bg-cream text-primary-dark">
          <Icon className="size-[18px]" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className={cn(role.label, "text-muted-foreground")}>{item.label}</p>
        <p className={cn(role.value, "mt-0 break-words sm:mt-1", item.tone === "alert" ? "text-destructive" : "text-navy", (href || onClick) && "group-hover:underline group-focus-visible:underline")}>{item.value}</p>
        {item.sub && <p className={cn("mt-0.5 break-words", role.sub, item.tone === "alert" ? "font-medium text-destructive" : cn("text-muted-foreground", !item.subOnPhone && "hidden sm:block"))}>{item.sub}</p>}
      </div>
      {(href || onClick) && <ChevronRight aria-hidden className="absolute right-2 top-2.5 size-4 shrink-0 text-muted-foreground opacity-40 sm:static sm:mt-1 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />}
    </>
  )
  if (href) {
    return (
      <Link href={href} data-slot="summary-cell" data-link className={cn(CELL, TARGET, "min-h-(--control-touch)", wide && WIDE)}>
        {body}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} data-slot="summary-cell" data-link className={cn(CELL, TARGET, "min-h-(--control-touch)", wide && WIDE)}>
        {body}
      </button>
    )
  }
  return (
    <div data-slot="summary-cell" className={cn(CELL, wide && WIDE)}>
      {body}
    </div>
  )
}
