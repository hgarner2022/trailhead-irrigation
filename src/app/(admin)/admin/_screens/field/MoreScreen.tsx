"use client"

import { ChevronRight, FileText, Inbox, LogOut, Receipt, Search, Settings, Briefcase, BarChart3, type LucideIcon } from "lucide-react"
import { AppTabBar, FieldHeader, FieldSection, HeaderButtons, type AppTab } from "@/components/blocks/field"
import { cn } from "@/lib/utils"
import { FieldShell } from "./FieldShell"

// More, the fourth tab (docs/plans/2026-12-01-field-app-design.md, section 1): the rest of "Everything" as one list, 72-high rows. Jobs, Quotes, Invoices, Inbox and Search are for everyone (Hannah, Dec 1 2026: a tech does all the
// office actions; only the schedule differs); Reports and Settings follow the existing admin rules, so `owner` draws them. The person is the first row (who is signed in) and Sign out is the last.

export type MoreRow = "jobs" | "quotes" | "invoices" | "inbox" | "search" | "reports" | "settings"

const ROWS: { id: MoreRow; label: string; icon: LucideIcon; owner?: boolean }[] = [
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "search", label: "Search", icon: Search },
  { id: "jobs", label: "Jobs", icon: Briefcase },
  { id: "quotes", label: "Quotes", icon: FileText },
  { id: "invoices", label: "Invoices", icon: Receipt },
  { id: "reports", label: "Reports", icon: BarChart3, owner: true },
  { id: "settings", label: "Settings", icon: Settings, owner: true },
]

export interface MoreScreenProps {
  person: { name: string; email: string; role: "owner" | "tech" }
  onOpen?: (row: MoreRow) => void
  onSignOut?: () => void
  onTab?: (tab: AppTab) => void
  onCreate?: () => void
  onInbox?: () => void
  unread?: boolean
}

export function MoreScreen({ person, onOpen, onSignOut, onTab, onCreate, onInbox, unread }: MoreScreenProps) {
  // Inbox and Search are hidden until Hannah says yes (docs/plans/2026-12-01-field-flows.md)
  const rows = ROWS.filter((r) => (!r.owner || person.role === "owner") && r.id !== "inbox" && r.id !== "search")
  const row = "min-h-14 flex w-full cursor-pointer items-center gap-4 px-4 text-left hover:bg-stone focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:outline-none"
  return (
    <FieldShell header={<FieldHeader title="More" line={`${person.name} · ${person.email}`} door={<HeaderButtons onCreate={onCreate} />} />} tabs={<AppTabBar current="more" onTab={onTab} />}>
      <FieldSection id="more-all" title="More" hideTitle>
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {rows.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button type="button" onClick={() => onOpen?.(id)} className={row}>
                <Icon className="size-6 text-navy" aria-hidden />
                <span className="flex-1 type-admin-label text-navy">{label}</span>
                {id === "inbox" && unread && <span aria-label="Unread" className="size-3 rounded-full bg-primary" />}
                <ChevronRight className="size-5 text-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </FieldSection>
      <button type="button" onClick={onSignOut} className={cn(row, "rounded-lg border border-border bg-card")}>
        <LogOut className="size-6 text-navy" aria-hidden />
        <span className="type-admin-label text-navy">Sign out</span>
      </button>
    </FieldShell>
  )
}
