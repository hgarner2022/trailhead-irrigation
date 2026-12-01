import type { ReactNode } from "react"
import { Bell, ChevronLeft, Plus } from "lucide-react"
import { FIELD_COLUMN, FIELD_FOCUS } from "./field-kit"
import { cn } from "@/lib/utils"

// The top of every field screen: the title and one line under it (the day, or the customer and the service), a quiet control at the right (the avatar, the inbox), and one quiet place (`status`) for the offline line.
// A drill-in screen has "‹ Today" above the title. The count is part of the line ("5 visits"), never a second header.

export interface FieldHeaderProps {
  title: string
  line?: ReactNode
  back?: { label: string; onBack: () => void }
  /** a quiet control at the right of the first row (the inbox bell, a person's avatar) */
  door?: ReactNode
  /** a chip or short state beside the line */
  status?: ReactNode
  /** 1 on a screen; 2 where a page shows several headers as examples */
  level?: 1 | 2
  className?: string
}

export function FieldHeader({ title, line, back, door, status, level = 1, className }: FieldHeaderProps) {
  return (
    <header data-slot="field-header" className={cn(FIELD_COLUMN, "flex flex-col gap-3 pt-4", className)}>
      {(back || door) && (
        <div className="flex min-h-12 items-center justify-between gap-3">
          {back ? (
            <button type="button" onClick={back.onBack} className={cn("-ml-2 flex min-h-12 cursor-pointer items-center gap-1 rounded-lg px-2 type-field-label text-navy", FIELD_FOCUS)}>
              <ChevronLeft className="size-6" aria-hidden />
              {back.label}
            </button>
          ) : (
            <span />
          )}
          {door}
        </div>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {level === 1 ? <h1 className="type-field-title text-navy [overflow-wrap:anywhere]">{title}</h1> : <h2 className="type-field-title text-navy [overflow-wrap:anywhere]">{title}</h2>}
          {line && <p className="mt-1 type-field-body text-foreground">{line}</p>}
        </div>
        {status && <div className="shrink-0 pt-1">{status}</div>}
      </div>
    </header>
  )
}

/** A round 48 px button for the header's right (the inbox bell, the avatar's initials): an icon or letters, a name for a screen reader, an optional unread dot. */
export function HeaderButton({ label, children, onClick, unread }: { label: string; children: ReactNode; onClick?: () => void; unread?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cn("relative flex size-12 cursor-pointer items-center justify-center rounded-full border border-border bg-background type-field-label text-navy hover:bg-stone", FIELD_FOCUS)}>
      {children}
      {unread && <span aria-label="Unread" className="absolute top-1 right-1 size-3 rounded-full bg-primary" />}
    </button>
  )
}

/** The two buttons every root screen has at the right: the inbox bell and "+" (quick create). Create is here, not in the tab bar: a tab is a place, never an action. */
export function HeaderButtons({ onInbox, unread, onCreate }: { onInbox?: () => void; unread?: boolean; onCreate?: () => void }) {
  return (
    <div className="flex gap-2">
      <HeaderButton label="Inbox" onClick={onInbox} unread={unread}>
        <Bell className="size-6" aria-hidden />
      </HeaderButton>
      <HeaderButton label="Create" onClick={onCreate}>
        <Plus className="size-6" aria-hidden />
      </HeaderButton>
    </div>
  )
}
