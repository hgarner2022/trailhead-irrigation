"use client"

import { NeedsAttention } from "@/components/blocks/NeedsAttention"
import type { ActionResult } from "@/components/blocks/needs-attention-action"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import type { RecordKey } from "@/lib/admin/record-url"
import type { Attention } from "@/lib/admin/types"
import { RecordOpenProvider } from "../RecordHost"

// Needs action on My day (Dec 1 2026, parity matrix N1): the office Home's own card and list (`NeedsAttention`), the rows about this person's own visits. A row opens its record in place (a visit, a job or a customer in the
// field's own screens) and keeps the office's one action button. This list IS the inbox: there is no bell (Hannah's decision (d)). Empty, it says the office's "Nothing needs you." and draws nothing else on a day that
// has no rows, so My day stays about the day.

export function FieldNeeds({ items, now, onOpen, onAction, className }: { items: Attention[]; now: string; onOpen: (key: RecordKey, id: string) => void; onAction?: (item: Attention) => Promise<ActionResult | void>; className?: string }) {
  if (items.length === 0) return null
  return (
    <Card data-slot="field-needs" className={className}>
      <CardHeader>
        <SectionHeading level={2}>Needs action</SectionHeading>
      </CardHeader>
      <CardContent>
        <RecordOpenProvider open={onOpen}>
          <NeedsAttention items={items} now={now} onAction={onAction} />
        </RecordOpenProvider>
      </CardContent>
    </Card>
  )
}
