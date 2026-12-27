import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import type { SettingsChange } from "@/lib/admin/types"
import { ChangeLog } from "./ChangeLog"
import { EmptyState } from "./EmptyState"
import { SectionHeading } from "./SectionHeading"

// The one list of the Settings screen (docs/plans/2026-11-18-admin-holistic-design.md, sections 8 and 9): a heading with the entry's
// one action at the right, a line of what the entry is for, then one row per thing (a person, a service, a key, a message, "Invoices"),
// each row a title with its buttons at the right and its facts under it as `FormRow inline`s (the recipe's 112px labels) with the
// control inline, then the change log under the list. A tab holds no markup of its own for a list. Every control inside commits when
// it is left, so an edit is one logged line; the screen's SaveBar writes them all. Pure render, no state.
//
// A long entry (Services: a dozen rows of a dozen facts each) can be given `openId` and `onOpenChange`: every row is then one closed line
// (its title, its quiet line, `summary` at the right) that is a button, and only the row named by `openId` shows its facts, so one thing is
// edited at a time. The host holds which one is open. Without `onOpenChange` every row is open, as before.

export interface SettingsRow {
  id: string
  title: ReactNode
  /** a quiet line under the title: an email, "Takes visits" */
  subtitle?: ReactNode
  /** buttons at the right of the title: Remove, Revoke */
  aside?: ReactNode
  /** the facts: `FormRow inline`s, or any one block (Messages' textarea) */
  children: ReactNode
  /** one fact per line instead of two columns from `lg`: a row whose facts are wide */
  single?: boolean
  /** a closed row's one status at the right of its title, in words ("Not offered"); drawn only in a list that opens one row at a time */
  summary?: ReactNode
  /** the row reads quieter: a thing that is switched off */
  quiet?: boolean
}

export interface SettingsListProps {
  /** the entry's name, the h2 under the page's h1 */
  title: string
  /** what the entry is for, one line */
  description?: ReactNode
  /** the entry's one action: Add person, Create key */
  action?: ReactNode
  rows: SettingsRow[]
  /** what shows when there are no rows */
  empty?: { title: string; line: string }
  /** the log under the list, newest first; left out, no log is drawn */
  changes?: SettingsChange[]
  /** with `onOpenChange`: the one row whose facts show; null when every row is closed */
  openId?: string | null
  /** given, the rows are closed lines that open one at a time; called with the row pressed, or null when the open one is pressed again */
  onOpenChange?: (id: string | null) => void
  /** the heading's id, when a screen draws two lists (the default is the same for every list) */
  headingId?: string
  className?: string
}

export function SettingsList({ title, description, action, rows, empty, changes, openId = null, onOpenChange, headingId = "settings-list-title", className }: SettingsListProps) {
  return (
    <section data-slot="settings-list" aria-labelledby={headingId} className={cn("space-y-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <SectionHeading level={2} id={headingId}>
            {title}
          </SectionHeading>
          {description && <p className="type-admin-meta text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {rows.length === 0 ? (
        empty ? (
          <EmptyState title={empty.title} line={empty.line} />
        ) : null
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {rows.map((row) => {
            const open = !onOpenChange || openId === row.id
            const subtitle = row.subtitle && <p className="type-admin-meta text-muted-foreground">{row.subtitle}</p>
            return (
              <li key={row.id} data-slot="settings-row" data-open={open || undefined} className={cn(onOpenChange ? "" : "space-y-4 p-4")}>
                {onOpenChange ? (
                  // The accordion shape: the heading holds the button (so the row is still a heading to a screen reader), and the button's hit area is the whole line.
                  <div className="relative flex min-h-14 items-center justify-between gap-3 rounded-lg p-4 hover:bg-stone/60 has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-ring">
                    <div className="min-w-0">
                      <SectionHeading level={3} className={cn(row.quiet && !open && "text-muted-foreground")}>
                        <button type="button" aria-expanded={open} aria-controls={`${headingId}-${row.id}`} onClick={() => onOpenChange(open ? null : row.id)} className="text-left outline-none after:absolute after:inset-0 after:content-['']">
                          {row.title}
                        </button>
                      </SectionHeading>
                      {subtitle}
                    </div>
                    <span className="flex shrink-0 items-center gap-2 type-admin-meta text-muted-foreground">
                      {row.summary}
                      <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <SectionHeading level={3}>{row.title}</SectionHeading>
                      {subtitle}
                    </div>
                    {row.aside && <div className="flex shrink-0 items-center gap-2">{row.aside}</div>}
                  </div>
                )}
                {open && (
                  <div id={onOpenChange ? `${headingId}-${row.id}` : undefined} className={cn("grid gap-x-8 gap-y-4", !row.single && "lg:grid-cols-2", onOpenChange && "border-t border-border p-4")}>
                    {row.children}
                    {onOpenChange && row.aside && <div className={cn("flex items-center gap-2", !row.single && "lg:col-span-2")}>{row.aside}</div>}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {changes && (
        <section aria-labelledby="settings-changes" className="space-y-2 pt-2">
          <SectionHeading id="settings-changes">Changes</SectionHeading>
          <ChangeLog changes={changes} />
        </section>
      )}
    </section>
  )
}

/** A fact with no control to edit it (a key's first characters, when it was last used): the label in the 112px column, the value beside it. */
export function SettingsFact({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div data-slot="settings-fact" className={cn("flex min-w-0 flex-col gap-1 md:grid md:grid-cols-[var(--label-col)_minmax(0,1fr)] md:items-start md:gap-x-3", className)}>
      <span className="type-admin-label text-foreground">{label}</span>
      <div className="min-w-0 type-admin-body text-foreground">{children}</div>
    </div>
  )
}
