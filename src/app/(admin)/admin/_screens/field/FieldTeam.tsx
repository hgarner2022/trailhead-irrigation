"use client"

import { ChevronRight } from "lucide-react"
import { FieldHeader } from "@/components/blocks/field"
import { groupHeading } from "@/components/blocks/TodayGroup"
import { FieldShell } from "./FieldShell"
import { rankTeam, type TeamRow } from "./team-model"

// Everyone's day on one screen (docs/plans/2026-12-02-field-app-holistic-design.md, 5.12): the full list behind Home's "Everyone", late first, then the least done; a row opens that person's Schedule through the people control. Pure props.
export function FieldTeam({ team, onPerson, onBack }: { team: TeamRow[]; onPerson: (id: string) => void; onBack?: () => void }) {
  return (
    <FieldShell header={<FieldHeader title="Everyone" line={`${team.length} people`} back={onBack ? { label: "Today", onBack } : undefined} />}>
      <ul data-slot="field-team" className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        {rankTeam(team).map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => onPerson(t.id)} className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-2 px-4 py-2 text-left outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
              <span className="type-admin-label text-navy">{t.name}</span>
              <span className="flex items-center gap-1 text-right type-admin-meta text-muted-foreground tabular-nums">
                {t.done} of {t.total} complete{t.late > 0 ? `, ${groupHeading("past", t.late)}` : ""}
                <ChevronRight className="size-5 shrink-0" aria-hidden />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </FieldShell>
  )
}
