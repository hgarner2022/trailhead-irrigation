"use client"

import { useState, useTransition } from "react"
import { CircleCheck } from "lucide-react"
import { Notice } from "@/components/blocks/Notice"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { ActionBar, CollectSheet, FieldChip, FieldHeader, type ChoiceRow } from "@/components/blocks/field"
import { money } from "@/lib/admin/format"
import type { PayChoice } from "@/lib/money/collect"
import type { FieldStop } from "./field-model"
import { fieldPlan, isWide, settledWords } from "./field-pay"
import { FieldShell } from "./FieldShell"

// "Done, paid?" right after Mark done (research, 2.3; Storybook only): the visit panel's beat two at field size. The amount from the lines, large; the ways from the same `collectPlan` in the same words and order (the card on file
// first and chosen; check, Venmo and cash on one row; an invoice and Pay later whole rows); the line under them says what the press does; the pinned bar says exactly what it does
// ("Charge $95", "Record $145 paid"). A card that did not go through says so and is not offered again. Settled, the screen says "Paid, Venmo" and who got the receipt, and the next visit is one press away (Open visit; it never opens itself).

type Answer = { ok: true } | { ok: false; message: string }

export interface PaidScreenProps {
  stop: FieldStop
  declined?: boolean
  onPay?: (choice: PayChoice, reference?: string, opts?: { amount?: number; notify?: boolean }) => Promise<Answer>
  onLater?: () => void
  next?: Pick<FieldStop, "street" | "service">
  onNext?: () => void
  onClose?: () => void
  initialSettled?: PayChoice
  initialChoice?: PayChoice
}

export function PaidScreen({ stop, declined = false, onPay, onLater, next, onNext, onClose, initialSettled, initialChoice }: PaidScreenProps) {
  const plan = fieldPlan(stop, declined)
  const [more, setMore] = useState(true)
  const shown = [...plan.options, ...(more ? plan.anotherWay : [])]
  const [choice, setChoice] = useState<PayChoice>(initialChoice ?? plan.initial)
  const [reference, setReference] = useState("")
  const [problem, setProblem] = useState(declined ? "The card didn't go through. Pick another way." : "")
  const [settled, setSettled] = useState<PayChoice | undefined>(initialSettled)
  const [pending, start] = useTransition()
  const picked = shown.find((o) => o.value === choice) ?? shown[0]!
  const handed = picked.value === "check" || picked.value === "venmo"
  const done = settled ? settledWords(settled, stop.firstName) : null
  const header = <FieldHeader title={stop.street} line={`${stop.customer} · ${stop.service}`} status={<FieldChip tone="good">Complete</FieldChip>} />

  const [amount, setAmount] = useState("")
  const press = (notify = true) => {
    setProblem("")
    if (picked.value === "later") return onLater?.()
    start(async () => {
      const out = onPay ? await onPay(picked.value, reference.trim() || undefined, { ...(plan.needsAmount && amount ? { amount: Number(amount) } : {}), ...(notify ? {} : { notify: false }) }) : ({ ok: true } as const)
      if (out.ok) setSettled(picked.value)
      else setProblem(out.message)
    })
  }

  if (done)
    return (
      <FieldShell header={header} bar={<ActionBar primary={next ? { label: "Open visit", onClick: onNext } : { label: "Close", onClick: onClose }} />}>
        <section role="status" aria-live="polite" className="flex flex-col gap-2 rounded-lg border border-border bg-card p-5">
          <CircleCheck className="size-9 text-positive-deep" aria-hidden />
          <p className="type-admin-title text-navy">{done.title}</p>
          <p className="type-admin-body">{done.line}</p>
        </section>
        {next && (
          <section aria-labelledby="field-paid-next" className="flex flex-col gap-1">
            <h2 id="field-paid-next" className="type-admin-label text-navy">
              Next visit
            </h2>
            <p className="type-admin-card text-navy">{next.street}</p>
            <p className="type-admin-body">{next.service}</p>
          </section>
        )}
      </FieldShell>
    )

  const options: ChoiceRow[] = [
    ...shown.map((o) => ({ value: o.value, label: o.label, wide: isWide(o.value), disabled: Boolean(o.disabled) })),
  ]
  return (
    <FieldShell header={header} bar={<ActionBar primary={{ label: picked.button, onClick: () => press(), disabled: pending || (handed && plan.needsAmount && !Number(amount)) }} />}>
      <div className="flex flex-col gap-2">
        <SectionHeading level={2} size="card">How is this paid?</SectionHeading>
      </div>
      <CollectSheet
        amount={money(plan.amount)}
        options={options}
        value={picked.value}
        onValue={(v) => setChoice(v as PayChoice)}
        line={picked.line}
        problem={problem || undefined}
        amountReceived={handed && plan.needsAmount ? { value: amount, onChange: setAmount } : undefined}
        onQuiet={handed ? () => press(false) : undefined}
        reference={handed ? { label: picked.value === "check" ? "Check number" : "Venmo handle", value: reference, onChange: setReference, numeric: picked.value === "check" } : undefined}
      />
      {plan.anotherWay.length > 0 && !more && (
        <button type="button" className="min-h-14 cursor-pointer rounded-lg border border-border bg-background type-admin-label text-navy hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring" onClick={() => (setMore(true), setChoice("check"))}>
          Paid another way
        </button>
      )}
      <Notice tone="info" className="sr-only">
        Payment
      </Notice>
    </FieldShell>
  )
}
