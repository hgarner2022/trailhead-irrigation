"use client"

import type { ReactNode } from "react"
import { useKeyboardFocus } from "../keyboard-focus"
import { ChevronLeft, Plus } from "lucide-react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"
import { useAdminBar } from "../admin-bar"
import { FIELD_FOCUS } from "./field-kit"
import { useFieldColumn } from "./field-column"

// The top of every field screen is the admin's page header on a phone: the title in `type-admin-title` (navy, Barlow Condensed), one quiet line of context under it, the page's controls at the right (the same outline icon
// button the admin uses), and on a drill-in screen "‹ Today" above the title, as the admin's side panels have it. Only the hit area is larger (48), and the safe area is padded at the top.

export interface FieldHeaderProps {
  title: string
  /** the line under the title: the day, or the customer and the service */
  line?: ReactNode
  back?: { label: string; onBack: () => void }
  /** controls at the right of the title row */
  door?: ReactNode
  /** a StatusPill beside the line */
  status?: ReactNode
  level?: 1 | 2
  /** a strip under the line (the day's progress) */
  children?: ReactNode
  className?: string
}

export function FieldHeader({ title, line, back, door, status, level = 1, children, className }: FieldHeaderProps) {
  const H = level === 1 ? "h1" : "h2"
  const { column } = useFieldColumn()
  // the ring shows only while the keyboard is steering: a screen that opens with the focus on its way back (a script's focus, a sheet closing) never draws a box round it
  const kbd = useKeyboardFocus()
  // inside the app's frame the header is the same on every screen (Hannah, Dec 3 2026): a root screen's title and its one summary line, or a drill-in's "‹ Parent", sit at the left of the frame's header; the screen keeps its own title (and
  // state) under it. Outside a frame (a story of one screen) the screen draws all of it itself.
  const bar = useAdminBar()
  const slot = bar?.mode === "bar" ? bar.title : null
  if (bar?.mode === "bar" && !slot) return null
  const backButton = back && (
    <button type="button" onClick={back.onBack} data-kbd={kbd.shown || undefined} {...kbd.handlers} className="-ml-2 flex min-h-12 w-fit cursor-pointer items-center gap-0.5 rounded-lg px-2 type-admin-label text-navy outline-hidden hover:bg-stone data-[kbd]:ring-2 data-[kbd]:ring-ring data-[kbd]:ring-offset-2">
      <ChevronLeft className="size-5" aria-hidden />
      {back.label}
    </button>
  )
  const rootHead = (
    <>
      <H className="type-admin-title text-navy [overflow-wrap:anywhere]">{title}</H>
      {line && <p className="type-admin-meta text-muted-foreground">{line}</p>}
    </>
  )
  const inlineTitle = !(slot && !back)
  // inside the app frame the frame header is the one banner of the page
  const Root = bar ? "div" : "header"
  return (
    <Root data-slot="field-header" className={className}>
      <div className={cn(column, "flex flex-col gap-1", slot ? "pt-0" : "pt-1")}>
        {back && !slot && (
          <div className="flex items-center justify-between gap-3">
            {backButton}
            {status}
          </div>
        )}
        {slot && back && createPortal(backButton, slot)}
        {slot && !back && createPortal(rootHead, slot)}
        <div className={cn("flex items-start justify-between gap-3", !inlineTitle && !door && !status && !children && "hidden")}>
          <div className="min-w-0">
            {inlineTitle && <H className="type-admin-title text-navy [overflow-wrap:anywhere]">{title}</H>}
            {((line && inlineTitle) || status) && (!back || slot) && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                {line && inlineTitle && <p className="type-admin-meta text-muted-foreground">{line}</p>}
                {status}
              </div>
            )}
          </div>
          {door && <div className="shrink-0">{door}</div>}
        </div>
        {children}
      </div>
    </Root>
  )
}

/** A 48 px outline icon button, the admin's own (a name for a screen reader, an optional unread dot). */
export function HeaderButton({ label, children, onClick, unread, href }: { label: string; children: ReactNode; onClick?: () => void; unread?: boolean; /** a link (Call in a thread's header is a tel: address) */ href?: string }) {
  const cls = cn("relative flex size-12 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-navy shadow-xs hover:bg-stone", FIELD_FOCUS)
  if (href)
    return (
      <a href={href} aria-label={label} className={cls}>
        {children}
      </a>
    )
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cls}>
      {children}
      {unread && <span aria-label="Unread" className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-primary" />}
    </button>
  )
}

/** The buttons at the right of a root screen: "+" (quick create) and, only when a screen offers one, a bell. Create is here, not in the tab bar: a tab is a place, never an action. */
export function HeaderButtons({ onInbox, unread, onCreate }: { onInbox?: () => void; unread?: boolean; onCreate?: () => void }) {
  return (
    <div className="flex gap-2">
      {onInbox && (
        <HeaderButton label="Inbox" onClick={onInbox} unread={unread}>
          <span aria-hidden className="size-5 rounded-full border-2 border-current" />
        </HeaderButton>
      )}
      <HeaderButton label="Create" onClick={onCreate}>
        <Plus className="size-5" aria-hidden />
      </HeaderButton>
    </div>
  )
}
