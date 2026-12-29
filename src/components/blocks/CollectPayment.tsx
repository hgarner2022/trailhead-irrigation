"use client"

import { Grid } from "@/components/ui/grid"
import { useId, useState, type ReactNode } from "react"
import { usePending } from "@/lib/client/use-pending"
import { createPortal } from "react-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { chargingWords, paidWords, receiptLine, type CollectPlan, type PayChoice, type PayOption } from "@/lib/money/collect"
import { cn } from "@/lib/utils"
import { FormRow } from "./FormRow"
import { useFooterSlot } from "./record-slot"
import { optionClass, optionDetailClass, optionGroup } from "./option-styles"
import { useKeyboardFocus } from "./keyboard-focus"

// "How is this paid?": the second beat of a finished visit, in one block for the visit panel and the job panel. Pure props. The
// choices come from `collectPlan` (the card on file first and selected, the cash ways, an invoice, Pay later only for a customer
// with no card; there is no Tap to pay row until it is built). Nothing moves money until the one button under the choices is pressed, and
// each press does exactly one thing: one payment row, or one invoice, or nothing at all for Pay later. A decline says so and
// offers the other ways; once it has gone through the block says what happened in the words of `words.ts`. Inside a record panel the
// one button goes to the panel's footer (`RecordFooter slot`), so beat two reads as the panel's body with the footer's primary; in a dialog it stays under the choices. Client component.

/** The office's "Include the visit report" box, word for word from the reviewed prototype (`design/confirm-copy.ts`, Send the invoice). */
export const REPORT_LABEL = "Include the visit report (the checklist and photos)"

export type Answer = { ok: true } | { ok: false; message: string }

export interface CollectPaymentProps {
  plan: CollectPlan
  /** "Spring turn-on · $145 unpaid": what is being paid for */
  summary: string
  /** the customer's first name, for "Receipt emailed to Andrea." */
  firstName: string
  /** the Charge button: `payments.chargeCard` */
  onCharge: (o?: { notify: boolean }) => Promise<Answer>
  /** the Record button: `payments.record` */
  onRecord: (input: { method: "check" | "venmo" | "cash"; reference?: string; amount?: number; notify?: boolean }) => Promise<Answer>
  /** Send the invoice: `invoices.send` */
  onInvoice: (options?: { report: boolean; notify?: boolean }) => Promise<Answer>
  /** Leave it unpaid: nothing is written */
  onLater: () => void
  onClose: () => void
  /** the words on the one button for the chosen way; the plan's own when left out */
  buttonLabel?: (picked: PayOption) => string
  /** the exact effect of the chosen way (what happens, to whom, how much), said under that option; the dialog's own button is the confirm, so no second dialog opens (a payment's receipt is not a notification: there is no "without notifying") */
  confirmFor?: (picked: PayOption, reference: string) => AskCopy | null
  /** a quiet "Pay later" beside the button (the plan's own name for leaving it unpaid; "Not now" is a customer word): leaves the job Done and unpaid, writes nothing */
  notNow?: boolean
  /** a check, Venmo or cash may be less than what is unpaid (a partial payment, `recordOfficePayment` allows it): the amount box shows with the full amount as its placeholder; left empty it records it all */
  partial?: boolean
  /** no signal (the field): a card charge needs signal, so its button is off up front and the line under the choices says why; a check, Venmo, cash or Pay later still go */
  offline?: boolean
  /** "list" is the phone's flat rows (every way shown, the chosen one tinted and saying its effect once, 48 high); "panel" is the office's */
  look?: "panel" | "list"
  /** called once the money has gone through (or the invoice has), so a panel can drop its Cancel and leave the one Close */
  onSettled?: () => void
  /** the money has gone through: the page changes state and says so in a toast, so the block shows no result card of its own and no Close (the way paid and its words are passed) */
  onDone?: (done: { way: PayChoice; title: string; line: string }) => void
  /** how the receipt goes: the customer's own channel (a phone gets a text); email when left out */
  receiptChannel?: "email" | "text"
  /** the words on the one button once it has gone through ("Next: 153 Weld County Rd 5" on the phone); "Close" when left out */
  closeLabel?: string
  /** the visit-report checkbox under "Send an invoice" when no `confirmFor` gives one (the live panels, which show no confirmation sentence): its label, checked by default; the invoice is sent with `report` as it stands */
  reportLabel?: string
  /** the amount that was paid ("$95"): the result reads "$95 paid" with the way under it ("Card. Receipt texted to Christopher.") */
  paidAmount?: string
  className?: string
}

// a way to pay is an option: navy when chosen, the same look as every choice in a form (`optionClass`); the radio inside keeps the group's keyboard behaviour and its ring shows on the box, only while the keyboard is steering (a click leaves no orange ring round the navy fill)
const RADIO = "flex min-h-14 items-start gap-3 px-3 py-2 type-admin-body has-[:disabled]:cursor-not-allowed has-[:disabled]:border-dashed"

// the phone's list look: a light row, the chosen one tinted with a primary border; the chosen row says what pressing the button does ONCE (the effect, in the customer's own channel), the others say nothing under their name
const LIST_ROW = "flex min-h-(--control-lg) items-start gap-3 rounded-lg border px-3 py-3 type-admin-body has-[:disabled]:cursor-not-allowed has-[:disabled]:border-dashed has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"

function Choice({ option, checked, disabled, onPick, effect, list }: { option: PayOption; checked: boolean; disabled: boolean; onPick: () => void; effect?: ReactNode; list?: boolean }) {
  const title = useId()
  const line = useId()
  const detail = list ? (checked && effect ? null : checked || option.disabled ? option.line : null) : option.line
  return (
    <div className={list ? cn(LIST_ROW, checked ? "border-primary bg-primary/10" : "border-border bg-card") : cn(optionClass({ selected: checked, focus: "hasKbd" }), RADIO)} onClick={() => !disabled && onPick()}>
      <input type="radio" name="pay-choice" value={option.value} checked={checked} disabled={disabled} onChange={onPick} aria-labelledby={title} aria-describedby={line} className={cn("mt-0.5 size-4 shrink-0 outline-none", checked && !list ? "accent-white" : "accent-primary")} />
      <span className="flex min-w-0 flex-col">
        <span id={title} className="font-medium">
          {option.label}
        </span>
        {detail && (
          <span id={line} className={list ? "text-muted-foreground" : optionDetailClass(checked)}>
            {detail}
          </span>
        )}
        {effect}
      </span>
    </div>
  )
}

/** The words of a confirmation; `reportOption` adds the visit-report checkbox (checked by default) and the two sentences it switches between. */
export interface AskCopy {
  title: string
  message: string
  confirmLabel: string
  reportOption?: { label: string; with: string; without: string }
  /** the quiet twin under the confirm's caret ("Record without notifying"): the confirm becomes a `SplitButton` and the handler gets `notify: false` */
  quiet?: string
}

export function CollectPayment({ plan, summary, firstName, onCharge, onRecord, onInvoice, onLater, onClose, buttonLabel, notNow, partial, look = "panel", offline = false, confirmFor, onSettled, onDone, receiptChannel = "email", closeLabel = "Close", paidAmount, reportLabel, className }: CollectPaymentProps) {
  const kbd = useKeyboardFocus()
  const [choice, setChoice] = useState<PayChoice>(plan.initial)
  const [more, setMore] = useState(look === "list")
  const [reference, setReference] = useState("")
  const [amount, setAmount] = useState("")
  const [problem, setProblem] = useState(plan.declined ? "The card didn't go through. Pick another way." : "")
  const [result, setResult] = useState<{ title: string; line: string } | null>(null)
  const [pending, start] = usePending()
  const [report, setReport] = useState(true)
  const shown = [...plan.options, ...(more ? plan.anotherWay : [])]
  const picked = shown.find((o) => o.value === choice) ?? shown[0]!
  const busy = pending || plan.charging
  // While the card is being charged the panel says so, from the press or from a charge already going through.
  const charging = plan.charging || (pending && picked.value === "card")
  const noSignal = offline && picked.value === "card"
  const handed = picked.value === "check" || picked.value === "venmo" || picked.value === "cash"
  const settle = (answer: Answer, doneWords: { title: string; line: string }) => {
    const done = paidAmount && doneWords.title.startsWith("Paid, ") ? { title: `${paidAmount} paid`, line: `${doneWords.title.slice(6).replace(/^./, (c) => c.toUpperCase())}. ${doneWords.line}` } : doneWords
    if (answer.ok) {
      if (onDone) onDone({ way: picked.value, ...done })
      else setResult(done)
      onSettled?.()
    } else setProblem(answer.message)
  }
  // The one button: in the footer of the panel it is in, else under the choices.
  const ask = confirmFor?.(picked, reference) ?? null
  const boxLabel = ask?.reportOption?.label ?? (!ask && reportLabel && picked.value === "invoice" ? reportLabel : null)
  const reportBox = boxLabel && (
    <span className="flex min-h-(--control-touch) items-center gap-3 font-medium">
      <input id="collect-report" type="checkbox" checked={report} onChange={(e) => setReport(e.target.checked)} aria-labelledby="collect-report-l" className={cn("size-5 shrink-0 cursor-pointer", look === "list" ? "accent-primary" : "accent-white")} />
      <span id="collect-report-l" className="cursor-pointer" onClick={() => setReport((r) => !r)}>{boxLabel}</span>
    </span>
  )
  const effectFor = ask ? (
    <span data-slot="collect-effect" className="mt-1 flex flex-col gap-1" onClick={(e) => e.stopPropagation()}>
      <span>{ask.reportOption ? (report ? ask.reportOption.with : ask.reportOption.without) : ask.message}</span>
      {reportBox}
    </span>
  ) : reportBox ? (
    <span data-slot="collect-effect" className="mt-1 flex flex-col gap-1" onClick={(e) => e.stopPropagation()}>
      {reportBox}
    </span>
  ) : undefined
  const slot = useFooterSlot()
  const place = (button: ReactNode) => (slot ? createPortal(button, slot) : button)
  const press = () => {
    setProblem("")
    if (picked.value === "later") return onLater()
    run()
  }
  const run = () => {
    start(async () => {
      const quiet = false
      if (picked.value === "card") settle(await onCharge(quiet ? { notify: false } : undefined), { title: paidWords("card_on_file"), line: receiptLine(firstName, receiptChannel) })
      else if (picked.value === "invoice") settle(await onInvoice({ report, ...(quiet ? { notify: false } : {}) }), { title: "Invoice sent", line: `A pay link went to ${firstName}.` })
      else if (handed) {
        const method = picked.value as "check" | "venmo" | "cash"
        settle(await onRecord({ method, ...(reference.trim() ? { reference: reference.trim() } : {}), ...((plan.needsAmount || partial) && amount ? { amount: Number(amount) } : {}), ...(quiet ? { notify: false } : {}) }), { title: paidWords(method), line: receiptLine(firstName, receiptChannel) })
      }
    })
  }
  if (result) {
    return (
      <div data-slot="collect-payment" data-state="done" className={cn("flex flex-col gap-3", className)}>
        <p className="type-admin-body text-muted-foreground">{summary}</p>
        <p role="status" className="font-display type-ui-2xl text-navy">{result.title}</p>
        <p className="type-admin-body">{result.line}</p>
        {place(
          <Button type="button" className={cn(!slot && "self-start", look === "list" && "w-full")} onClick={onClose}>
            {closeLabel}
          </Button>,
        )}
      </div>
    )
  }
  return (
    <div data-slot="collect-payment" className={cn("flex flex-col gap-3", className)}>
      {summary && <p className="type-admin-body text-muted-foreground">{summary}</p>}
      {charging && plan.cardWords && (
        <p role="status" className="type-admin-label">
          {chargingWords(plan.amount, plan.cardWords)}
        </p>
      )}
      <fieldset className={cn("flex flex-col gap-2", optionGroup)} disabled={busy} data-kbd={kbd.shown || undefined} {...kbd.handlers}>
        {/* The panel's or dialog's own heading says it once, so the legend is for a screen reader only. */}
        <legend className="sr-only">How is this paid?</legend>
        {shown.map((o) => (
          <Choice key={o.value} option={o} checked={picked.value === o.value} disabled={busy || Boolean(o.disabled)} onPick={() => setChoice(o.value)} effect={picked.value === o.value ? effectFor : undefined} list={look === "list"} />
        ))}
      </fieldset>
      {plan.anotherWay.length > 0 && !more && look !== "list" && (
        <Button type="button" variant="ghost" className="self-start text-muted-foreground" onClick={() => (setMore(true), setChoice("check"))}>
          Paid another way
        </Button>
      )}
      {handed && (
        <Grid cols={{ base: 2 }} gap="snug" align="stretch">
          <FormRow label={picked.value === "check" ? "Check number" : picked.value === "venmo" ? "Venmo handle" : "Note"} hint="Optional.">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} className="min-h-(--control-touch)" />
          </FormRow>
          {(plan.needsAmount || partial) && (
            <FormRow label="Amount received">
              <Input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder={plan.needsAmount ? "$" : String(plan.amount)} className="min-h-(--control-touch)" />
            </FormRow>
          )}
        </Grid>
      )}
      <p role="alert" className="type-admin-body text-destructive empty:hidden">
        {noSignal ? "Needs signal." : problem}
      </p>
      {place(
        <div className={cn("flex flex-wrap items-center gap-2", !slot && "w-full")}>
          <Button type="button" className="w-full sm:w-auto" disabled={busy || noSignal || (handed && plan.needsAmount && !Number(amount))} onClick={press}>
            {buttonLabel ? buttonLabel(picked) : picked.button}
          </Button>
          {notNow && !plan.options.some((o) => o.value === "later") && (
            <Button type="button" variant={look === "list" ? "outline" : "ghost"} className={look === "list" ? "w-full" : "text-muted-foreground"} disabled={busy} onClick={onLater}>
              Pay later
            </Button>
          )}
        </div>,
      )}
    </div>
  )
}
