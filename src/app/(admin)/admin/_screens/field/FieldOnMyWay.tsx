"use client"

import { useState } from "react"
import { FieldSheet } from "@/components/blocks/field"
import { footerConfirms, type ConfirmFacts } from "../design/confirm-copy"
import { onMyWayText } from "./field-view"

// On my way, the office's confirmation words (`footerConfirms["On my way"]`) in the field's one sheet: a grabber, the title, the one-line consequence, the exact text in a quiet block, ONE primary ("Send and start"), the other way as a
// plain row under it ("Start without notifying") and Cancel. It names the signed-in person (`facts.who`, the first name of the person on the visit). Once per visit per day; the API says why when it cannot go. The same sheet on My day and on the visit.

export interface FieldOnMyWayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** the customer, the street and the person who is coming */
  facts: ConfirmFacts
  /** `notify` false is the quiet start: nothing is texted */
  onConfirm: (notify: boolean) => Promise<{ ok: true } | { ok: false; message: string }>
}

export function FieldOnMyWay({ open, onOpenChange, facts, onConfirm }: FieldOnMyWayProps) {
  const copy = footerConfirms(facts)["On my way"]!
  const [problem, setProblem] = useState("")
  const go = async (notify: boolean) => {
    const out = await onConfirm(notify)
    if (!out.ok) setProblem(out.message)
    else setProblem("")
  }
  return (
    <FieldSheet open={open} onOpenChange={onOpenChange} title={copy.title} description={copy.message} primary={{ label: copy.confirmLabel ?? "Send and start", onClick: () => go(true) }} secondary={{ label: copy.quiet!, onClick: () => go(false) }}>
      <p data-slot="on-my-way-text" className="whitespace-pre-wrap rounded-lg bg-stone p-3 type-admin-body">
        {onMyWayText(facts.who ?? "Ryan", facts.address)}
      </p>
      {problem && (
        <p role="alert" className="mt-3 type-admin-body text-destructive">
          {problem}
        </p>
      )}
    </FieldSheet>
  )
}
