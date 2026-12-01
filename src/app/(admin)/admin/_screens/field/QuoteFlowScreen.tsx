"use client"

import { useState } from "react"
import { Notice } from "@/components/blocks/Notice"
import { StatusPill } from "@/components/blocks/StatusPill"
import { ActionBar, FieldHeader, FieldSheet, NewCustomerSheet, type NewCustomerValue } from "@/components/blocks/field"
import { NO_TAX, type TaxRule } from "@/lib/jobs/tax"
import { money } from "@/lib/admin/format"
import { FieldShell } from "./FieldShell"
import { CustomerStep, DetailsStep, LinesStep, ReviewStep } from "./QuoteSteps"
import { EMPTY_QUOTE, QUOTE_STEPS, STEP_TITLE, canSend, nextStep, prevStep, stepProblem, totalOf, type QuoteCustomer, type QuoteDraft, type QuoteStep } from "./quote-flow-model"

// "Send a quote" from the "+" (Hannah, Dec 1 2026): one screen per step, the pinned bar carrying Continue and, on the last step, the office's "Send the quote"; "Save" keeps a Draft from any step after the customer. The quote it makes
// is the office's own (`quote-flow-model.ts`), so what is sent is what the customer's quote page shows. After the send the screen says the state the office shows, Sent, and where it went. Pure props over a fixture; nothing is sent.

type Answer = { ok: true } | { ok: false; message: string }

export interface QuoteFlowScreenProps {
  customers: readonly QuoteCustomer[]
  tax?: TaxRule
  /** a story starts here */
  initial?: { step?: QuoteStep; draft?: QuoteDraft; sent?: boolean }
  onSend?: (draft: QuoteDraft) => Promise<Answer>
  onSave?: (draft: QuoteDraft) => Promise<Answer>
  onClose?: () => void
}

export function QuoteFlowScreen({ customers, tax = NO_TAX, initial, onSend, onSave, onClose }: QuoteFlowScreenProps) {
  const [step, setStep] = useState<QuoteStep>(initial?.step ?? "customer")
  const [draft, setDraft] = useState<QuoteDraft>(initial?.draft ?? EMPTY_QUOTE)
  const [sent, setSent] = useState(initial?.sent ?? false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState("")
  const [adding, setAdding] = useState(false)
  const [fresh, setFresh] = useState<NewCustomerValue>({ name: "", mobile: "", street: "", town: "Erie", email: "" })
  const [list, setList] = useState(customers)
  const problem = stepProblem(step, draft, tax)
  const last = step === "review"
  const where = draft.channel === "both" ? "text and email" : draft.channel
  const addCustomer = () => {
    const c: QuoteCustomer = { id: `new-${list.length}`, name: fresh.name.trim(), first: fresh.name.trim().split(" ")[0]!, ...(fresh.mobile.trim() ? { phone: fresh.mobile.trim() } : {}), ...(fresh.email?.trim() ? { email: fresh.email.trim() } : {}), street: fresh.street.trim(), town: fresh.town ?? "Erie", onFile: false }
    setList([c, ...list])
    setDraft({ ...draft, customer: c })
    setAdding(false)
  }
  const send = async () => {
    const out = onSend ? await onSend(draft) : ({ ok: true } as const)
    if (out.ok) setSent(true)
    else setError(out.message)
  }
  const save = async () => {
    const out = onSave ? await onSave(draft) : ({ ok: true } as const)
    if (out.ok) (setSaved(true), setError(""))
    else setError(out.message)
  }
  if (sent)
    return (
      <FieldShell header={<FieldHeader title="Quote sent" line={draft.customer?.name} />} bar={<ActionBar primary={{ label: "Done", onClick: onClose }} />}>
        <section role="status" aria-live="polite" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <StatusPill status="quote-sent" label="Sent" size="lg" className="self-start" />
          <p className="type-admin-body text-foreground">
            {money(totalOf(draft.lines, tax))} to {draft.customer?.first} by {where}. It reads Sent on the quote and on {draft.customer?.first}&apos;s page until they approve.
          </p>
        </section>
      </FieldShell>
    )
  return (
    <FieldShell
      header={<FieldHeader title={STEP_TITLE[step]} line={`${QUOTE_STEPS.indexOf(step) + 1} of ${QUOTE_STEPS.length}`} back={{ label: step === "customer" ? "Cancel" : STEP_TITLE[prevStep(step)], onBack: step === "customer" ? () => onClose?.() : () => setStep(prevStep(step)) }} />}
      bar={
        <ActionBar
          secondary={draft.customer ? { label: "Save", onClick: save } : undefined}
          primary={last ? { label: "Send the quote", disabled: !canSend(draft, tax), onClick: send } : { label: "Continue", disabled: Boolean(problem), onClick: () => (setSaved(false), setStep(nextStep(step))) }}
        />
      }
    >
      {saved && (
        <Notice tone="success" role="status" className="type-admin-body">
          Saved as a draft.
        </Notice>
      )}
      {error && (
        <Notice tone="error" role="alert" className="type-admin-body">
          {error}
        </Notice>
      )}
      {step === "customer" && <CustomerStep customers={list} value={draft.customer} onChange={(customer) => setDraft({ ...draft, customer })} onNew={() => setAdding(true)} />}
      {step === "lines" && <LinesStep draft={draft} onChange={setDraft} rule={tax} />}
      {step === "details" && <DetailsStep draft={draft} onChange={setDraft} rule={tax} />}
      {step === "review" && <ReviewStep draft={draft} onChange={setDraft} rule={tax} />}
      <FieldSheet open={adding} onOpenChange={setAdding} title="New customer" primary={{ label: "Add customer", disabled: !fresh.name.trim() || !fresh.street.trim(), onClick: addCustomer }}>
        <NewCustomerSheet value={fresh} onChange={setFresh} />
      </FieldSheet>
    </FieldShell>
  )
}
