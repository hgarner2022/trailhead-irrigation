"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormRow } from "@/components/blocks/FormRow"
import { Notice } from "@/components/blocks/Notice"
import { ChoiceRows, type ChoiceRow } from "./ChoiceRows"

// "How is this paid?" at field size (the research, 2.3: the amount large and prefilled, the methods as large rows, one confirm that says exactly what it does). The body only: the screen puts the confirm in the
// ActionBar (a full screen) or the FieldSheet footer (from the Everything door). The amount is never typed here; changing a price is an office tool. The card on file is first and chosen, check, Venmo and cash share
// one row, an invoice and Pay later are whole rows, and A check number or a Venmo handle may be left empty.

export interface CollectSheetProps {
  /** "$95", already formatted */
  amount: string
  options: ChoiceRow[]
  value: string
  onValue: (value: string) => void
  /** what pressing the confirm does, in one sentence ("Charges the Visa ending 4242 for $95.") */
  line: string
  reference?: { label: string; value: string; onChange: (value: string) => void; numeric?: boolean }
  problem?: string
  /** the office's "Amount received" for a visit with no price yet */
  amountReceived?: { value: string; onChange: (value: string) => void }
  /** the office's "Record without notifying" under a handed payment: the same record, no receipt */
  onQuiet?: () => void
}

export function CollectSheet({ amount, options, value, onValue, line, reference, problem, amountReceived, onQuiet }: CollectSheetProps) {
  const narrow = options.filter((o) => !o.wide)
  const first = options.filter((o) => o.wide && o.value === "card")
  const rest = options.filter((o) => o.wide && o.value !== "card")
  return (
    <div data-slot="field-collect" className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
      <p className="type-admin-figure text-navy" aria-label={`Amount ${amount}`}>
        {amount}
      </p>
      {problem && (
        <Notice tone="error" role="alert" className="type-admin-body">
          {problem}
        </Notice>
      )}
      {first.length > 0 && <ChoiceRows legend="On file" options={first} value={value} onChange={onValue} />}
      {narrow.length > 0 && <ChoiceRows legend="Paid another way" options={narrow} value={value} onChange={onValue} grid />}
      {rest.length > 0 && <ChoiceRows legend="More ways" options={rest} value={value} onChange={onValue} />}
      <p className="type-admin-body text-foreground">{line}</p>
      {amountReceived && (
        <FormRow label="Amount received">
          <Input inputMode="numeric" value={amountReceived.value} onChange={(e) => amountReceived.onChange(e.target.value.replace(/\D/g, ""))} placeholder="$" className="h-12 type-admin-body md:type-admin-body" />
        </FormRow>
      )}
      {reference && (
        <FormRow label={reference.label} hint="Optional.">
          <Input value={reference.value} onChange={(e) => reference.onChange(e.target.value)} inputMode={reference.numeric ? "numeric" : "text"} className="h-12 type-admin-body md:type-admin-body" />
        </FormRow>
      )}
      {reference && onQuiet && (
        <Button type="button" variant="ghost" size="field" className="text-navy" onClick={onQuiet}>
          Record without notifying
        </Button>
      )}
    </div>
  )
}
