"use client"

import { EmptyState } from "@/components/blocks/EmptyState"
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { RECORD_ROW, RecordList, RecordRowEnd, RecordRowText } from "@/components/blocks/RecordPanel"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { SERVICE_LIST } from "@/lib/services"
import type { AdminData, JobLine, ServiceItem } from "@/lib/admin/types"
import { AddLineDialog, type LineDraft } from "./AddLineDialog"
import type { JobActions } from "./job-actions-types"
import { savedItemsOf } from "./saved-items"
import { lineSubline } from "./job-page-model"
import { money } from "@/lib/admin/format"

// The Lines section of the job panel: what was sold, one row each, a canceled line struck through, an unpriced line saying
// $0, a Tax line only when there is sales tax, and the total. On an open one-off job a manager changes the price and quantity of a line in place (the total
// follows), cancels a line, and adds one, all in the one Add a line dialog a quote uses too: a saved item from Settings, or a line of its own. A tech, a pass and a job paid in full
// see the plain list. Every change goes through `lines.add`, `lines.update` and `lines.cancel`, which refuse what is wrong.

/** What a canceled job's canceled lines were worth, whole dollars: shown struck through where the total would be, so "$0" stays the word for lines nobody has priced. */
export const canceledAmount = (lines: readonly Pick<JobLine, "quantity" | "unitPrice" | "cancelledAt">[]): number => lines.filter((l) => l.cancelledAt).reduce((sum, l) => sum + l.quantity * l.unitPrice, 0)

/** The Total of a job: its figure, else the struck-through amount of its canceled lines, else $0 (nothing priced). */
export function TotalWords({ total, lines }: { total: number; lines: readonly Pick<JobLine, "quantity" | "unitPrice" | "cancelledAt">[] }) {
  if (total > 0) return <>{money(total)}</>
  const was = canceledAmount(lines)
  return was > 0 ? <del data-slot="total-canceled" className="text-muted-foreground">{money(was)}</del> : <>$0</>
}

export interface JobLinesSectionProps {
  jobId: string
  lines: JobLine[]
  /** whole dollars, cancelled lines left out, with the sales tax */
  total: number
  /** the sales tax in `total`; the Tax line shows only above zero */
  tax?: number
  data: Pick<AdminData, "services">
  /** the yard's zones, for the price of a service sold by zones */
  zones?: number | null
  /** a manager of an open one-off job may change the lines; everyone else reads the list */
  editable: boolean
  actions?: JobActions
  /** the Add a line dialog is open; the job panel's footer opens it when Add a line is the primary. Left out, the section keeps its own. */
  adding?: boolean
  onAddingChange?: (adding: boolean) => void
  /** the footer carries the Add a line button, so the section does not draw a second one */
  addInFooter?: boolean
  /** inside a card with its own title: no heading of its own */
  bare?: boolean
}

export function JobLinesSection({ jobId, lines, total, tax = 0, data, zones, editable, actions, adding: addingProp, onAddingChange, addInFooter = false, bare = false }: JobLinesSectionProps) {
  const [editing, setEditing] = useState<string | null>(null)
  const [own, setOwn] = useState(false)
  const adding = addingProp ?? own
  const setAdding = onAddingChange ?? setOwn
  const items = useMemo(() => savedItemsOf(data.services ?? (SERVICE_LIST as readonly ServiceItem[]), zones), [data.services, zones])
  const line = lines.find((l) => l.id === editing && !l.cancelledAt)
  const add = async ({ name, description, amount, quantity, item }: LineDraft) => {
    const input = { jobId, name, description: description || null, quantity, unitPrice: amount, ...(item ? { serviceKey: item.key } : {}) }
    if (!actions) return void console.info("add line", input)
    const out = await actions.addLine(input)
    return out.ok ? undefined : out
  }
  const save = async (id: string, { name, description, amount, quantity }: LineDraft) => {
    const changes = { name, description: description || null, quantity, unitPrice: amount }
    if (!actions) return void console.info("update line", id, changes)
    const out = await actions.updateLine(id, changes)
    return out.ok ? undefined : out
  }
  const cancel = async (id: string) => {
    if (!actions) return (console.info("cancel line", id), setEditing(null))
    const out = await actions.cancelLine(id)
    if (!out.ok) return out
    setEditing(null)
  }
  return (
    <section aria-labelledby={bare ? undefined : "job-lines"} data-slot="job-lines">
      {!bare && <SectionHeading id="job-lines">Lines</SectionHeading>}
      {lines.length === 0 ? (
        <EmptyState size="sm" className="mt-2" title="No lines yet." />
      ) : (
        // each line as the prototype draws it: the name over what the visit includes, the price at the right; a manager of an open one-off job also gets Edit
        <RecordList className={bare ? "mt-0" : undefined}>
          {lines.map((line) => (
            <li key={line.id}>
              <div className={`flex min-h-(--control-touch) items-center ${RECORD_ROW} ${line.cancelledAt ? "text-muted-foreground line-through" : ""}`}>
                <RecordRowText title={line.name} detail={lineSubline(line)} wrap />
                <RecordRowEnd>
                  <span className="tabular-nums">{line.unitPrice > 0 ? money(line.quantity * line.unitPrice) : ""}</span>
                </RecordRowEnd>
                {editable && !line.cancelledAt && (
                  <Button type="button" variant="ghost" size="sm" className="shrink-0 no-underline" aria-label={`Edit ${line.name}`} onClick={() => setEditing(line.id)}>
                    Edit
                  </Button>
                )}
              </div>
            </li>
          ))}
        </RecordList>
      )}
      {tax > 0 && (
        <p className="mt-2 flex justify-between type-admin-body" data-slot="job-tax">
          <span>Tax</span>
          <span className="tabular-nums">{money(tax)}</span>
        </p>
      )}
      <p className="mt-2 flex justify-between type-admin-body font-semibold" data-slot="job-total">
        <span>Total</span>
        <span className="tabular-nums"><TotalWords total={total} lines={lines} /></span>
      </p>
      {editable && !adding && !addInFooter && (
        <Button type="button" variant="outline" className="mt-3" onClick={() => setAdding(true)}>
          Add a line
        </Button>
      )}
      {editable && adding && <AddLineDialog items={items} onClose={() => setAdding(false)} onSave={add} />}
      {editable && line && (
        <AddLineDialog
          key={line.id}
          items={items}
          line={{ name: line.name, description: line.description, amount: line.unitPrice, quantity: line.quantity }}
          canChange={false}
          onClose={() => setEditing(null)}
          onSave={(l) => save(line.id, l)}
          onRemove={() => cancel(line.id)}
          removeLabel="Cancel line"
        />
      )}
    </section>
  )
}
