"use client"

import type { BookedVisitLine } from "@/components/blocks/BookedCard"
import { whoIsComingFirst } from "@/emails/format"

// The visits of a Season Pass reserved, a plain list directly under the wallet card (Hannah, Nov 23 2026: nothing dark over the card): one row per visit with its name, the exact day and time or the
// timing preference in the account's own words; then the one sentence that says when a preference is scheduled, said once under the list however many visits wait on one (as on the pass page);
// then the street and who is coming. Pure props.

export function PassVisitsList({ lines, where, who }: { lines: readonly BookedVisitLine[]; where: string; who?: string | null }) {
  return (
    <section data-slot="booked-visits" aria-label="Your visits" className="mt-6">
      <ul className="divide-y divide-border border-y border-border">
        {lines.map((v) => (
          <li key={v.name} data-slot="booked-visit" className="py-4">
            <p className="type-option text-navy">{v.name}</p>
            <p className="mt-1.5 type-body text-foreground">{v.when}</p>
          </li>
        ))}
      </ul>
      {[...new Set(lines.flatMap((v) => (v.note ? [v.note] : [])))].map((note) => (
        <p key={note} className="mt-3 type-meta text-muted-foreground">
          {note}
        </p>
      ))}
      <p className="mt-4 type-body text-foreground">{lines.some((v) => !v.note) ? `${where}. ${whoIsComingFirst({ who })} is coming.` : `${where}.`}</p>
    </section>
  )
}
