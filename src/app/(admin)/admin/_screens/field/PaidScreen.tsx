"use client"

import { useState, useTransition } from "react"
import { FormRow } from "@/components/blocks/FormRow"
import { Notice } from "@/components/blocks/Notice"
import { optionClass, optionGroup } from "@/components/blocks/option-styles"
import { useKeyboardFocus } from "@/components/blocks/keyboard-focus"
import { StatusPill } from "@/components/blocks/StatusPill"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { money } from "@/lib/admin/format"
import type { PayChoice } from "@/lib/money/collect"
import { cn } from "@/lib/utils"
import type { FieldStop } from "./field-model"
import { fieldPlan, isWide, settledWords } from "./field-pay"
import { FieldShell } from "./FieldShell"

// "Done, paid?": the screen right after Mark done (docs/audit/2026-11-30/field-app.md, sketch 3; Storybook only). It is the visit panel's beat two
// ("How is this paid?") at field size: the amount from the visit's lines, large, then the ways to pay as big chips from the same plan and in the
// same words (the card on file first and chosen), the line under the chips saying what the press does, a check number or Venmo handle that may be
// left empty, and one pinned button that says exactly what it does ("Charge $95", "Record $145 paid"). A card that did not go through says so and
// the card is not offered again. Once it has gone through the screen says "Paid, Venmo" and who got the receipt, and the next visit is one press away.

type Answer = { ok: true } | { ok: false; message: string }

export interface PaidScreenProps {
  stop: FieldStop
  /** the card's last try did not go through */
  declined?: boolean
  /** the one press: charge, record, send the invoice; Pay later is `onLater` */
  onPay?: (choice: PayChoice, reference?: string) => Promise<Answer>
  onLater?: () => void
  /** the next stop of the day, for "Next visit" once it is paid */
  next?: Pick<FieldStop, "street" | "service">
  onNext?: () => void
  onClose?: () => void
  /** start on the settled state (a story) */
  initialSettled?: PayChoice
  /** start with this way chosen (a story) */
  initialChoice?: PayChoice
}

export function PaidScreen({ stop, declined = false, onPay, onLater, next, onNext, onClose, initialSettled, initialChoice }: PaidScreenProps) {
  const plan = fieldPlan(stop, declined)
  const [more, setMore] = useState(false)
  const shown = [...plan.options, ...(more ? plan.anotherWay : [])]
  const [choice, setChoice] = useState<PayChoice>(initialChoice ?? plan.initial)
  const [reference, setReference] = useState("")
  const [problem, setProblem] = useState(declined ? "The card didn't go through. Pick another way." : "")
  const [settled, setSettled] = useState<PayChoice | undefined>(initialSettled)
  const [pending, start] = useTransition()
  const kbd = useKeyboardFocus()
  const picked = shown.find((o) => o.value === choice) ?? shown[0]!
  const handed = picked.value === "check" || picked.value === "venmo" || picked.value === "cash"
  const done = settled ? settledWords(settled, stop.firstName) : null

  const press = () => {
    setProblem("")
    if (picked.value === "later") return onLater?.()
    start(async () => {
      const out = onPay ? await onPay(picked.value, reference.trim() || undefined) : ({ ok: true } as const)
      if (out.ok) setSettled(picked.value)
      else setProblem(out.message)
    })
  }

  const header = { title: stop.street, line: `${stop.customer} · ${stop.service}`, badge: <StatusPill status="done" size="lg" /> }

  if (done) {
    const footer = next ? (
      <Button size="field-primary" className="w-full" onClick={onNext}>
        Open visit
      </Button>
    ) : (
      <Button size="field-primary" className="w-full" onClick={onClose}>
        Close
      </Button>
    )
    return (
      <FieldShell {...header} footer={footer}>
        <section role="status" aria-live="polite" className="flex flex-col gap-2 rounded-lg border border-border bg-card p-5">
          <p className="type-title text-navy">{done.title}</p>
          <p className="text-lg">{done.line}</p>
        </section>
        {next && (
          <section aria-labelledby="field-paid-next" className="flex flex-col gap-1">
            <h2 id="field-paid-next" className="type-caption text-muted-foreground">
              Next visit
            </h2>
            <p className="type-heading text-navy">{next.street}</p>
            <p className="text-lg">{next.service}</p>
          </section>
        )}
      </FieldShell>
    )
  }

  const footer = (
    <Button size="field-primary" className="w-full" disabled={pending} onClick={press}>
      {picked.button}
    </Button>
  )
  return (
    <FieldShell {...header} footer={footer}>
      <section aria-labelledby="field-paid" className="flex flex-col gap-4">
        <div>
          <h2 id="field-paid" className="type-heading text-navy">
            How is this paid?
          </h2>
          <p className="type-figure mt-2 text-navy">{money(plan.amount)}</p>
        </div>
        {problem && (
          <Notice tone="error" role="alert" className="text-base">
            {problem}
          </Notice>
        )}
        <div role="radiogroup" aria-label="How is this paid?" className={cn("grid grid-cols-3 gap-4", optionGroup)} data-kbd={kbd.shown || undefined} {...kbd.handlers}>
          {shown.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={picked.value === o.value}
              disabled={pending || Boolean(o.disabled)}
              onClick={() => setChoice(o.value)}
              className={cn(optionClass({ selected: picked.value === o.value, focus: "selfKbd" }), "flex min-h-16 items-center justify-center px-3 py-2 text-center text-lg font-semibold disabled:cursor-not-allowed disabled:border-dashed", isWide(o.value) ? "col-span-3" : "col-span-1")}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className="text-lg text-foreground">{picked.line}</p>
        {plan.anotherWay.length > 0 && !more && (
          <Button size="field" variant="outline" className="w-full" onClick={() => (setMore(true), setChoice("check"))}>
            Paid another way
          </Button>
        )}
        {handed && picked.value !== "cash" && (
          <FormRow label={picked.value === "check" ? "Check number (optional)" : "Venmo handle (optional)"}>
            <Input value={reference} onChange={(e) => setReference(e.target.value)} inputMode={picked.value === "check" ? "numeric" : "text"} className="h-14 text-lg" />
          </FormRow>
        )}
      </section>
    </FieldShell>
  )
}
