"use client"

import { useState } from "react"
import { Pencil, Plus, Search, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormRow } from "@/components/blocks/FormRow"
import { PriceLines, PriceTotal } from "@/components/blocks/PriceLines"
import { SegmentedControl } from "@/components/blocks/SegmentedControl"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { StatusPill } from "@/components/blocks/StatusPill"
import { ChoiceRows, FieldSheet } from "@/components/blocks/field"
import { money } from "@/lib/admin/format"
import { depositOf } from "../design/quotes/quote-deposit"
import type { Channel } from "../design/quotes/quote-model"
import { NO_TAX, type TaxRule } from "@/lib/jobs/tax"
import type { ServiceDef } from "@/lib/services"
import { channelProblem, channelsFor, customLine, depositAmount, lineFromService, priceBook, subtotalOf, taxOf, totalOf, type DraftLine, type QuoteCustomer, type QuoteDraft } from "./quote-flow-model"

// The four steps of the field quote (one screen each, the pinned bar carries Continue and Send; `QuoteFlowScreen` holds the state). Customer: search, or a new one. Lines: the price book by zone, a custom line, edit, remove, the
// running total with its tax rows. Deposit: none, dollars or a percent, and the office's "A line after the words". Review: the customer's own quote page (the same words and blocks), then Send by text, email or both.

export function CustomerStep({ customers, value, onChange, onNew }: { customers: readonly QuoteCustomer[]; value?: QuoteCustomer; onChange: (c?: QuoteCustomer) => void; onNew: () => void }) {
  const [q, setQ] = useState("")
  const rows = customers.filter((c) => `${c.name} ${c.street}`.toLowerCase().includes(q.trim().toLowerCase()))
  if (value)
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-4">
          <div className="min-w-0">
            <p className="type-admin-label text-navy">{value.name}</p>
            <p className="type-admin-body text-foreground">{[value.phone, value.email].filter(Boolean).join(" · ") || "No contact on file"}</p>
            <p className="type-admin-body text-foreground">
              {value.street}, {value.town}
            </p>
          </div>
          {value.onFile && <StatusPill status="lapsed" label="On file" />}
        </div>
        <Button size="field" variant="outline" onClick={() => onChange(undefined)}>
          Change customer
        </Button>
      </div>
    )
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input aria-label="Find a customer" placeholder="Name or street" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 pl-9" />
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {rows.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onChange(c)} className="flex min-h-14 w-full cursor-pointer flex-col justify-center px-4 py-2 text-left hover:bg-stone focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:outline-none">
              <span className="type-admin-label text-navy">{c.name}</span>
              <span className="type-admin-meta text-muted-foreground">
                {c.street}, {c.town}
              </span>
            </button>
          </li>
        ))}
        {rows.length === 0 && <li className="px-4 py-3 type-admin-body text-muted-foreground">No customers match.</li>}
      </ul>
      <Button size="field" variant="outline" onClick={onNew}>
        <Plus className="size-4" aria-hidden /> New customer
      </Button>
    </div>
  )
}

export function LinesStep({ draft, onChange, rule = NO_TAX, book = priceBook() }: { draft: QuoteDraft; onChange: (d: QuoteDraft) => void; rule?: TaxRule; book?: readonly ServiceDef[] }) {
  const [editing, setEditing] = useState<DraftLine | "new" | null>(null)
  const [f, setF] = useState({ name: "", description: "", quantity: "1", price: "" })
  const open = (l: DraftLine | "new") => {
    setF(l === "new" ? { name: "", description: "", quantity: "1", price: "" } : { name: l.name, description: l.description ?? "", quantity: String(l.quantity ?? 1), price: String(l.amount) })
    setEditing(l)
  }
  const qty = Number(f.quantity)
  const ready = f.name.trim() !== "" && /^\d+$/.test(f.price) && Number.isInteger(qty) && qty >= 1
  const save = () => {
    const id = editing === "new" || editing === null ? `l${draft.lines.length + 1}-${f.name}` : editing.id
    const line = { ...customLine(id, f.name, Number(f.price), qty, f.description), ...(editing && editing !== "new" && editing.taxable ? { taxable: true } : {}) }
    onChange({ ...draft, lines: editing === "new" || editing === null ? [...draft.lines, line] : draft.lines.map((l) => (l.id === id ? line : l)) })
    setEditing(null)
  }
  const tax = taxOf(draft.lines, rule)
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="q-zones" className="flex flex-col gap-3">
        <SectionHeading id="q-zones" level={2} size="section">What is this for?</SectionHeading>
        <FormRow label="Zones" hint="The price follows the zone count.">
          <Input inputMode="numeric" value={draft.zones} onChange={(e) => onChange({ ...draft, zones: Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1) })} className="h-12 w-24" />
        </FormRow>
        <ChoiceRows
          legend="Price book"
          options={book.map((s) => ({ value: s.key, label: s.name, detail: s.price === undefined ? undefined : money(lineFromService(s, draft.zones, "x").amount) }))}
          value=""
          onChange={(key) => {
            const s = book.find((x) => x.key === key)!
            onChange({ ...draft, lines: [...draft.lines, lineFromService(s, draft.zones, `l${draft.lines.length + 1}-${key}`)] })
          }}
        />
        <Button size="field" variant="outline" onClick={() => open("new")}>
          <Plus className="size-4" aria-hidden /> Add a line
        </Button>
      </section>
      <section aria-labelledby="q-lines" className="flex flex-col gap-2">
        <SectionHeading id="q-lines" level={2} size="section">Lines</SectionHeading>
        {draft.lines.length === 0 ? (
          <p className="type-admin-body text-muted-foreground">Leave it empty while the line has no price.</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            {draft.lines.map((l) => (
              <li key={l.id} className="flex items-center gap-2 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block type-admin-label text-navy">{l.name}</span>
                  {(l.quantity ?? 1) > 1 && <span className="block type-admin-meta text-muted-foreground">{l.quantity} at {money(l.amount)}</span>}
                  {l.description && <span className="block type-admin-meta text-muted-foreground">{l.description}</span>}
                </span>
                <span className="type-admin-label tabular-nums">{l.amount === 0 ? "No price" : money(l.amount * (l.quantity ?? 1))}</span>
                <Button size="touch-icon" variant="ghost" aria-label={`Edit line ${l.name}`} onClick={() => open(l)}>
                  <Pencil className="size-4" />
                </Button>
                <Button size="touch-icon" variant="ghost" aria-label={`Remove this line ${l.name}`} onClick={() => onChange({ ...draft, lines: draft.lines.filter((x) => x.id !== l.id) })}>
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {draft.lines.length > 0 && (
          <div data-slot="quote-total-rows" className="flex flex-col gap-1 px-1 pt-1">
            {tax > 0 && (
              <>
                <p className="flex justify-between type-admin-body"><span>Subtotal</span><span className="tabular-nums">{money(subtotalOf(draft.lines))}</span></p>
                <p className="flex justify-between type-admin-body"><span>Sales tax</span><span className="tabular-nums">{money(tax)}</span></p>
              </>
            )}
            <p className="flex justify-between type-admin-section text-navy"><span>Total</span><span className="tabular-nums">{money(totalOf(draft.lines, rule))}</span></p>
          </div>
        )}
      </section>
      <FieldSheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === "new" ? "Add a line" : "Edit line"} primary={{ label: "Save", disabled: !ready, onClick: save }}>
        <div className="flex flex-col gap-3">
          <FormRow label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="h-12" /></FormRow>
          <FormRow label="Description" hint="Optional."><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="h-12" /></FormRow>
          <div className="grid grid-cols-2 gap-3">
            <FormRow label="Quantity"><Input inputMode="numeric" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} className="h-12" /></FormRow>
            <FormRow label="Price of one, in dollars"><Input inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} className="h-12" /></FormRow>
          </div>
        </div>
      </FieldSheet>
    </div>
  )
}

export function DetailsStep({ draft, onChange, rule = NO_TAX }: { draft: QuoteDraft; onChange: (d: QuoteDraft) => void; rule?: TaxRule }) {
  const total = totalOf(draft.lines, rule)
  const res = depositOf(total, draft.deposit)
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="q-dep" className="flex flex-col gap-3">
        <SectionHeading id="q-dep" level={2} size="section">Deposit</SectionHeading>
        <SegmentedControl label="Deposit" value={draft.deposit.mode} onChange={(m) => onChange({ ...draft, deposit: { mode: m as "none" | "dollars" | "percent", value: "" } })} options={[{ value: "none", label: "None" }, { value: "dollars", label: "Dollars" }, { value: "percent", label: "Percent" }]} />
        {draft.deposit.mode !== "none" && (
          <FormRow label={draft.deposit.mode === "dollars" ? "Deposit in dollars" : "Deposit as a percent of the total"} error={res.problem || undefined}>
            <Input inputMode="decimal" value={draft.deposit.value} onChange={(e) => onChange({ ...draft, deposit: { ...draft.deposit, value: e.target.value } })} className="h-12" />
          </FormRow>
        )}
        {res.amount !== null && <p className="type-admin-body text-foreground">Deposit due when they approve: {money(res.amount)} of {money(total)}.</p>}
      </section>
      <FormRow label="A line after the words, if you want one" hint="Optional.">
        <Input value={draft.note} onChange={(e) => onChange({ ...draft, note: e.target.value })} className="h-12" />
      </FormRow>
    </div>
  )
}

export function ReviewStep({ draft, onChange, rule = NO_TAX }: { draft: QuoteDraft; onChange: (d: QuoteDraft) => void; rule?: TaxRule }) {
  const has = channelsFor(draft.customer)
  const dep = depositAmount(draft, rule)
  const tax = taxOf(draft.lines, rule)
  const lines = [...draft.lines.map((l) => ({ name: l.name, value: l.amount === 0 ? "No price" : money(l.amount * (l.quantity ?? 1)), notes: [l.description, (l.quantity ?? 1) > 1 ? `${l.quantity} at ${money(l.amount)}` : undefined] })), ...(tax > 0 ? [{ name: "Sales tax", value: money(tax) }] : [])]
  const problem = channelProblem(draft)
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="q-prev" data-slot="quote-preview" className="rounded-lg border border-border bg-card p-4">
        <p className="type-admin-meta text-muted-foreground">What {draft.customer?.first} sees</p>
        <h2 id="q-prev" className="mt-1 type-admin-card text-navy">Your quote</h2>
        <p className="mb-3 type-admin-body text-foreground">{draft.customer?.street}, {draft.customer?.town}</p>
        <PriceLines lines={lines} />
        <PriceTotal value={money(totalOf(draft.lines, rule))} />
        {dep !== null && <PriceLines className="mt-4" lines={[{ name: "Deposit due when you approve", value: money(dep) }]} />}
        {draft.note && <p className="mt-3 type-admin-body text-foreground">{draft.note}</p>}
      </section>
      <section aria-labelledby="q-by" className="flex flex-col gap-2">
        <SectionHeading id="q-by" level={2} size="section">Send by</SectionHeading>
        <SegmentedControl
          label="Send by"
          value={draft.channel}
          onChange={(c) => onChange({ ...draft, channel: c as Channel })}
          options={[
            { value: "text", label: "Text", disabled: !has.text, reason: "No mobile number on file" },
            { value: "email", label: "Email", disabled: !has.email, reason: "No email on file" },
            { value: "both", label: "Both", disabled: !(has.text && has.email), reason: !has.text ? "No mobile number on file" : "No email on file" },
          ]}
        />
        {problem && <p role="alert" className="type-admin-body text-destructive">{problem}</p>}
      </section>
    </div>
  )
}
