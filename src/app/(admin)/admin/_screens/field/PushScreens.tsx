"use client"

import { BellOff } from "lucide-react"
import { ChecklistRows, FieldHeader } from "@/components/blocks/field"
import { NeedsAttention } from "@/components/blocks/NeedsAttention"
import { SectionCard } from "@/components/blocks/SectionCard"
import type { Attention } from "@/lib/admin/types"
import { FieldShell } from "./FieldShell"
import { pushOf, pushesFor, type PushId } from "./push-model"
import type { PushSample } from "./push-fixture"

// Push notifications in the prototype (Storybook only; nothing is sent). Three pieces: the pushes as the lock screen lists them (the alert's own name as the title, its own sentence as the body; a silent one only raises
// the badge), the Needs action list they map to (the office's own block, `NeedsAttention`), and one person's settings under More: one row per kind of push, on or off, in the alert's existing name.

/** The lock screen's list: one card per push, newest first as given. A silent push is drawn with a muted bell: it raises the badge and waits in Needs action. */
export function PushList({ pushes, label = "Notifications" }: { pushes: PushSample[]; label?: string }) {
  return (
    <ul aria-label={label} data-slot="push-list" className="flex flex-col gap-2">
      {pushes.map((p) => {
        const def = pushOf(p.id)
        return (
          <li key={p.id} data-silent={def.silent || undefined} className="flex flex-col gap-1 rounded-lg border border-border bg-card px-4 py-3 shadow-sm">
            <span className="flex items-center justify-between gap-3 type-admin-meta text-muted-foreground">
              <span className="flex items-center gap-1.5">
                Trailhead
                {def.silent && <BellOff className="size-3.5" aria-label="Badge only" />}
              </span>
              <span>{p.time}</span>
            </span>
            <span className="type-admin-label text-navy">{def.title}</span>
            <span className="type-admin-body text-foreground [overflow-wrap:anywhere]">{p.body}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** The pushes beside the list they map to: what the lock screen shows, then what waits in the app (Needs action, the office's own rows; a tap on a push opens the same record its row opens). */
export function PushOverview({ pushes, rows, now }: { pushes: PushSample[]; rows: Attention[]; now: string }) {
  return (
    <FieldShell header={<FieldHeader title="Notifications" />}>
      <PushList pushes={pushes} />
      <SectionCard title="Needs action" id="push-needs-action">
        <NeedsAttention items={rows} now={now} readOnly />
      </SectionCard>
    </FieldShell>
  )
}

export interface NotificationSettingsProps {
  role: "admin" | "tech"
  /** the kinds this person turned off */
  off: PushId[]
  onToggle: (id: PushId, on: boolean) => void
  onBack?: () => void
  /** where Back goes, in that screen's own name */
  backLabel?: string
}

/** One person's notification settings, under More: every kind of push they can be sent, on or off, named as the alert is named in the office. */
export function NotificationSettingsScreen({ role, off, onToggle, onBack, backLabel = "More" }: NotificationSettingsProps) {
  const items = pushesFor(role).map((p) => ({ id: p.id, label: p.title, done: !off.includes(p.id) }))
  return (
    <FieldShell header={<FieldHeader title="Notifications" back={onBack ? { label: backLabel, onBack } : undefined} />}>
      <ChecklistRows label="Notifications" items={items} onChange={(id, on) => onToggle(id as PushId, on)} />
    </FieldShell>
  )
}
