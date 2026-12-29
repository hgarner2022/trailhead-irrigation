"use client"

import { officeServices, type OfficeService } from "./new-job-model"
import { Grid } from "@/components/ui/grid"
import { EmptyState } from "@/components/blocks/EmptyState"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { RECORD_ROW, RecordList, RecordRowEnd, RecordRowText } from "@/components/blocks/RecordPanel"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { SERVICE_LIST } from "@/lib/services"
import type { AdminData, JobLine, ServiceItem } from "@/lib/admin/types"
import type { JobActions } from "./job-actions-types"
import { FORM_STATUS } from "./use-runner"
import { lineSubline } from "./job-page-model"
import { money } from "@/lib/admin/format"
import { SelectField } from "@/components/blocks/SelectField"

// The Lines section of the job panel: what was sold, one row each, a canceled line struck through, an unpriced line saying
// $0, a Tax line only when there is sales tax, and the total. On an open one-off job a manager changes the price and quantity of a line in place (the total
// follows), cancels a line, and adds one from the active catalogue or as a free line, each in one dialog. A tech, a pass and a job paid in full
// see the plain list. Every change goes through `lines.add`, `lines.update` and `lines.cancel`, which refuse what is wrong.

const FREE = "free"

/** What a canceled job's canceled lines were worth, whole dollars: shown struck through where the total would be, so "$0" stays the word for lines nobody has priced. */
export const canceledAmount = (lines: readonly Pick<JobLine, "quantity" | "unitPrice" | "cancelledAt">[]): number => lines.filter((l) => l.cancelledAt).reduce((sum, l) => sum + l.quantity * l.unitPrice, 0)

/** The Total of a job: its figure, else the struck-through amount of its canceled lines, else $0 (nothing priced). */
export function TotalWords({ total, lines }: { total: number; lines: readonly Pick<JobLine, "quantity" | "unitPrice" | "cancelledAt">[] }) {
  if (total > 0) return <>{money(total)}</>
  const was = canceledAmount(lines)
  return was > 0 ? <del data-slot="total-canceled" className="text-muted-foreground">{money(was)}</del> : <>$0</>
}

/** Change the quantity and price of a live line, or cancel it; one dialog. */
function EditLineDialog({ line, actions, open, onOpenChange }: { line: JobLine; actions?: JobActions; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [quantity, setQuantity] = useState(String(line.quantity))
  const [price, setPrice] = useState(String(line.unitPrice))
  const [problem, setProblem] = useState("")
  const [cancelling, setCancelling] = useState(false)
  const save = async () => {
    const changes = { quantity: Math.max(1, Number(quantity) || 1), unitPrice: Number(price) || 0 }
    if (!actions) return (console.info("update line", line.id, changes), { ok: true as const })
    return actions.updateLine(line.id, changes)
  }
  const cancel = async () => {
    if (!actions) return (console.info("cancel line", line.id), onOpenChange(false))
    setCancelling(true)
    const out = await actions.cancelLine(line.id)
    setCancelling(false)
    if (out.ok) onOpenChange(false)
    else setProblem(out.message)
  }
  return (
    <ConfirmDialog slot="edit-line" title={`Edit ${line.name}`} confirmLabel="Save" open={open} onOpenChange={onOpenChange} onConfirm={save}>
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        <FormRow label="Quantity">
          <Input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))} className="min-h-(--control-touch)" />
        </FormRow>
        <FormRow label="Price each">
          <Input inputMode="numeric" value={price} placeholder="$0" onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} className="min-h-(--control-touch)" />
        </FormRow>
      </Grid>
      <Button type="button" variant="ghost" className="self-start text-destructive hover:text-destructive" disabled={cancelling} onClick={cancel}>
        Cancel line
      </Button>
      <p role="alert" className={`${FORM_STATUS} text-destructive`}>
        {problem}
      </p>
    </ConfirmDialog>
  )
}

/** Add a line from the active catalogue or as a free line with its own name; one dialog. */
function AddLineDialog({ jobId, services, actions, open, onOpenChange }: { jobId: string; services: readonly OfficeService[]; actions?: JobActions; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [what, setWhat] = useState(FREE)
  const [name, setName] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [price, setPrice] = useState<string | null>(null)
  const service = services.find((s) => s.service.key === what)
  const shownPrice = price ?? (service?.price !== undefined ? String(service.price) : "")
  const ready = service ? true : name.trim().length > 0
  const add = async () => {
    const input = {
      jobId,
      quantity: Math.max(1, Number(quantity) || 1),
      unitPrice: Number(shownPrice) || 0,
      ...(service ? { serviceKey: service.service.key } : { name: name.trim() }),
    }
    if (!actions) return (console.info("add line", input), { ok: true as const })
    return actions.addLine(input)
  }
  return (
    <ConfirmDialog slot="add-line" title="Add a line" confirmLabel="Add a line" confirmDisabled={!ready} open={open} onOpenChange={onOpenChange} onConfirm={add}>
      <FormRow label="What was added">
        <SelectField value={what} onChange={(e) => (setWhat(e.target.value), setPrice(null))}>
          <option value={FREE}>Something else, with its own name</option>
          {services.map((s) => (
            <option key={s.service.key} value={s.service.key}>
              {s.name}
            </option>
          ))}
        </SelectField>
      </FormRow>
      {!service && (
        <FormRow label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} className="min-h-(--control-touch)" />
        </FormRow>
      )}
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        <FormRow label="Quantity">
          <Input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))} className="min-h-(--control-touch)" />
        </FormRow>
        <FormRow label="Price each">
          <Input inputMode="numeric" value={shownPrice} placeholder="$0" onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} className="min-h-(--control-touch)" />
        </FormRow>
      </Grid>
    </ConfirmDialog>
  )
}

export interface JobLinesSectionProps {
  jobId: string
  lines: JobLine[]
  /** whole dollars, cancelled lines left out, with the sales tax */
  total: number
  /** the sales tax in `total`; the Tax line shows only above zero */
  tax?: number
  data: Pick<AdminData, "services">
  /** the yard's zones: the band and the price a service has here */
  zones?: number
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
  const services = officeServices(data.services ?? (SERVICE_LIST as readonly ServiceItem[]), zones)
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
              {editable && editing === line.id && <EditLineDialog key={line.id} line={line} actions={actions} open onOpenChange={(o) => !o && setEditing(null)} />}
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
      {editable && <AddLineDialog key={String(adding)} jobId={jobId} services={services} actions={actions} open={adding} onOpenChange={setAdding} />}
    </section>
  )
}
