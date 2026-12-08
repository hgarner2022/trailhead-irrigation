"use client"

import { Bell } from "lucide-react"
import { ChevronRight } from "lucide-react"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"
import { FieldEmpty, FieldHeader, FieldLoading, OfflineBanner } from "@/components/blocks/field"
import { clockWords } from "@/components/blocks/time-grid-model"
import { longDay } from "@/lib/admin/format"
import { clockMinutes } from "../today-model"
import { FieldShell } from "./FieldShell"
import type { ActivityRow } from "./activity-model"

// Activity: what has happened, newest first, Today and Earlier (Jobber's Activity feed). Each row is the office's own sentence for the event (`eventWords`), the customer and street under it, and the time; a row opens its record. Empty, loading, failed
// and offline are the app's own states.

export interface ActivityScreenProps {
  today: ActivityRow[]
  earlier: ActivityRow[]
  /** "Chris Dawson, 154 Aspen Ct" for a row */
  about: (row: ActivityRow) => string
  onOpen: (row: ActivityRow) => void
  onBack: () => void
  loading?: boolean
  failed?: { onRetry?: () => void }
  offline?: { waiting: number }
}

function Group({ title, rows, about, onOpen }: { title: string; rows: ActivityRow[]; about: ActivityScreenProps["about"]; onOpen: ActivityScreenProps["onOpen"] }) {
  if (rows.length === 0) return null
  return (
    <section aria-labelledby={`activity-${title}`} data-slot="activity-group" className="flex flex-col gap-2">
      <SectionHeading id={`activity-${title}`} level={2} size="section">{title}</SectionHeading>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => onOpen(r)} className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="type-admin-body text-foreground [overflow-wrap:anywhere]">{r.text}</span>
                <span className="type-admin-meta text-muted-foreground"><span className="whitespace-nowrap">{clockWords(clockMinutes(r.at))}</span> · {about(r)}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ActivityScreen({ today, earlier, about, onOpen, onBack, loading, failed, offline }: ActivityScreenProps) {
  return (
    <FieldShell banner={offline && <OfflineBanner waiting={offline.waiting} />} header={<FieldHeader title="Activity" back={{ label: "Home", onBack }} />}>
      {failed ? (
        <AdminErrorState kind="error" onRetry={failed.onRetry} />
      ) : loading ? (
        <FieldLoading />
      ) : today.length + earlier.length === 0 ? (
        <FieldEmpty icon={Bell} title="Nothing yet" />
      ) : (
        <>
          <Group title="Today" rows={today} about={about} onOpen={onOpen} />
          {[...new Set(earlier.map((r) => r.day))].map((d) => (
            <Group key={d} title={longDay(d)} rows={earlier.filter((r) => r.day === d)} about={about} onOpen={onOpen} />
          ))}
        </>
      )}
    </FieldShell>
  )
}
