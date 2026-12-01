"use client"

import { useState } from "react"
import { Plus, X } from "lucide-react"
import { FormRow } from "@/components/blocks/FormRow"
import { StatusPill } from "@/components/blocks/StatusPill"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FIELD_PRIMARY } from "./field-kit"
import { ChoiceRows, type ChoiceRow } from "./ChoiceRows"
import { FieldSection } from "./FieldSection"

// "Send a quote" (the research, 2.2): the service's catalogue price IS the quote (eight times in ten), one row to pick; an odd part is one more line, two fields, never a price book; the total is pinned under the lines;
// the deposit is one switch when payments are wired; and the footer says how it goes out ("Send by text to (303) 555-0101"). No discount, tax or message fields on the phone, and no good/better/best. A sent quote shows
// its one pill and its total, nothing to edit.

export interface QuoteLine {
  id: string
  name: string
  amount: string
}

export interface QuoteSheetProps {
  customer: { name: string; line: string }
  services: ChoiceRow[]
  service: string
  onService: (id: string) => void
  lines: QuoteLine[]
  onAddLine: (name: string, amount: number) => void
  onRemoveLine: (id: string) => void
  /** "$240" */
  total: string
  channel: "text" | "email"
  channels: { text?: string; email?: string }
  onChannel: (c: "text" | "email") => void
  deposit?: { on: boolean; amount: string; onToggle: (on: boolean) => void }
  /** once sent, the sheet shows the state */
  sent?: boolean
}

export function QuoteSheet({ customer, services, service, onService, lines, onAddLine, onRemoveLine, total, channel, channels, onChannel, deposit, sent }: QuoteSheetProps) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState("")
  const [amount, setAmount] = useState("")
  const value = Number(amount)
  const ready = name.trim().length > 0 && Number.isFinite(value) && value > 0
  if (sent)
    return (
      <div data-slot="field-quote-sent" className="flex flex-col gap-3">
        <StatusPill status="quote-sent" size="lg" className="self-start" />
        <p className="type-field-stop text-navy">{customer.name}</p>
        <p className="type-field-figure text-navy">{total}</p>
      </div>
    )
  const ways: ChoiceRow[] = [
    ...(channels.text ? [{ value: "text", label: "Text", detail: channels.text }] : []),
    ...(channels.email ? [{ value: "email", label: "Email", detail: channels.email }] : []),
  ]
  return (
    <div data-slot="field-quote" className="flex flex-col gap-6">
      <div>
        <p className="type-field-label text-navy">{customer.name}</p>
        <p className="type-field-meta text-foreground">{customer.line}</p>
      </div>
      <FieldSection id="quote-service" title="Service">
        <ChoiceRows legend="Service" options={services} value={service} onChange={onService} />
      </FieldSection>
      <FieldSection id="quote-lines" title="Lines">
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {lines.map((l) => (
            <li key={l.id} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
              <span className="type-field-body">{l.name}</span>
              <span className="flex items-center gap-2">
                <span className="type-field-label tabular-nums">{l.amount}</span>
                <button type="button" aria-label={`Remove ${l.name}`} onClick={() => onRemoveLine(l.id)} className="flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-lg hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
                  <X className="size-5" aria-hidden />
                </button>
              </span>
            </li>
          ))}
          <li className="flex min-h-14 items-center justify-between gap-3 bg-stone px-4 py-2">
            <span className="type-field-label">Total</span>
            <span className="type-field-label tabular-nums">{total}</span>
          </li>
        </ul>
        {adding ? (
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
            <FormRow label="Line">
              <Input value={name} onChange={(e) => setName(e.target.value)} className="h-14 type-field-body md:type-field-body" />
            </FormRow>
            <FormRow label="Amount">
              <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className="h-14 type-field-body md:type-field-body" />
            </FormRow>
            <div className="grid grid-cols-2 gap-3">
              <Button size="field" variant="outline" onClick={() => (setAdding(false), setName(""), setAmount(""))}>
                Cancel
              </Button>
              <Button size="field" className={FIELD_PRIMARY} disabled={!ready} onClick={() => (onAddLine(name.trim(), value), setAdding(false), setName(""), setAmount(""))}>
                Add line
              </Button>
            </div>
          </div>
        ) : (
          <Button size="field" variant="outline" className="w-full" onClick={() => setAdding(true)}>
            <Plus className="size-5" aria-hidden />
            Add a line
          </Button>
        )}
      </FieldSection>
      {deposit && (
        <button type="button" role="switch" aria-checked={deposit.on} onClick={() => deposit.onToggle(!deposit.on)} className="field-row flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 text-left focus-visible:ring-2 focus-visible:ring-ring">
          <span className="type-field-label">Deposit {deposit.amount}</span>
          <span aria-hidden className={deposit.on ? "type-field-label text-positive-deep" : "type-field-label text-foreground"}>
            {deposit.on ? "On" : "Off"}
          </span>
        </button>
      )}
      {ways.length > 1 && (
        <FieldSection id="quote-send" title="Send by">
          <ChoiceRows legend="Send by" options={ways} value={channel} onChange={(v) => onChannel(v as "text" | "email")} />
        </FieldSection>
      )}
    </div>
  )
}
