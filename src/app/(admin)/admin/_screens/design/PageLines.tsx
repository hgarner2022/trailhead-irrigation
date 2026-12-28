"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { LineItemList } from "@/components/blocks/LineItemList"
import { RECORD_ROW, RecordList, RecordRowEnd, RecordRowText } from "@/components/blocks/RecordPanel"
import { SectionCard } from "@/components/blocks/SectionCard"
import { TextLink } from "@/components/blocks/TextLink"
import { cn } from "@/lib/utils"
import { money } from "@/lib/admin/format"
import { AddLineDialog, EditLineDialog } from "./PageLineDialogs"
import { changeLines, lineDetail, lineItemsOf, lineTotalsOf, type LineChange, type PageLine } from "./record-page-model"

// "What's included" on the job page with the job panel's live line editing (docs/plans/2026-11-30-panels-to-pages-plan.md, table 2, Lines): while the
// lines may change (`linesRule`), each live line has Edit (quantity, price each, Cancel line) and the card has Add a line; a canceled line stays,
// struck through. When they may not change the card is the plain list with the API's own refusal under it, so a button is never offered only to be
// refused. A technician gets the list and no words. Each change is one `LineChange` (`onChange`); the lines follow at once here.

export interface PageLinesProps {
  lines: readonly PageLine[]
  /** whole dollars already paid on the job */
  paid?: number
  rule: { editable: boolean; why?: string }
  onChange?: (c: LineChange) => void
}

export function PageLines({ lines: initial, paid = 0, rule, onChange }: PageLinesProps) {
  const [lines, setLines] = useState<PageLine[]>([...initial])
  const [editing, setEditing] = useState<PageLine | null>(null)
  const [adding, setAdding] = useState(false)
  const apply = (c: LineChange) => (setLines((l) => changeLines(l, c)), onChange?.(c))
  return (
    <SectionCard title="What's included" id="included-h" action={rule.editable ? <TextLink onClick={() => setAdding(true)}>Add a line</TextLink> : undefined}>
      {rule.editable ? (
        <RecordList data-slot="page-lines">
          {lines.map((l) => (
            <li key={l.id} data-slot="page-line" data-canceled={l.canceled || undefined} className={cn("flex min-h-(--control-touch) items-center", RECORD_ROW, l.canceled && "text-muted-foreground line-through")}>
              <RecordRowText title={l.name} detail={l.canceled ? "canceled" : lineDetail(l)} />
              <RecordRowEnd>
                <span className="tabular-nums">{l.unitPrice > 0 ? money(l.quantity * l.unitPrice) : ""}</span>
              </RecordRowEnd>
              {!l.canceled && (
                <Button type="button" variant="ghost" size="sm" className="shrink-0" aria-label={`Edit ${l.name}`} onClick={() => setEditing(l)}>
                  Edit
                </Button>
              )}
            </li>
          ))}
        </RecordList>
      ) : (
        <LineItemList lines={lineItemsOf(lines)} totals={lineTotalsOf(lines, paid)} />
      )}
      {/* the totals under the editable rows: the same list's totals, its empty rows hidden */}
      {rule.editable && <LineItemList lines={[]} totals={lineTotalsOf(lines, paid)} className="[&>ul]:hidden" />}
      {rule.why && (
        <p data-slot="lines-refused" className="mt-3 type-admin-meta text-muted-foreground">
          {rule.why}.
        </p>
      )}
      {editing && <EditLineDialog line={editing} onClose={() => setEditing(null)} onChange={apply} />}
      {adding && <AddLineDialog onClose={() => setAdding(false)} onChange={apply} />}
    </SectionCard>
  )
}
