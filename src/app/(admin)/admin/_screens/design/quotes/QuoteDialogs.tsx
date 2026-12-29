"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { SegmentedControl } from "@/components/blocks/SegmentedControl"
import { SplitButton } from "@/components/blocks/SplitButton"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { quoteLink, quoteReminderText, quoteText, quoteSubject, quoteReminderSubject, quoteLead, quoteReminderLead } from "@/lib/portal/quote-words"
import { REMINDER_LINE_MAX } from "../confirm-copy"
import { QUOTE_ARCHIVE_REASONS, type QuoteArchiveReason } from "../requests/request-model"
import { depositOf, linesTotal, money, type Channel, type DepositHow, type Party, type QuoteLine, type QuoteRecord } from "./quote-model"
import { TextLink } from "@/components/blocks/TextLink"
import { SelectField } from "@/components/blocks/SelectField"

// The questions of the quote (docs/plans/2026-11-20-requests-and-quotes-research.md, 4.6; Hannah's answers 3 to 8 of Nov 20 2026; the quote is its own record from Nov 22 2026).
// Every action that reaches the customer confirms in a dialog that states its exact effect and the channel from their contact preference, with a "without notifying" caret on a send;
// a reminder has none, because the reminder is the notification. A deposit is none by default, typed as dollars or a percent, frozen as dollars and never above the total. Approving
// makes the job, and the dialog says so. Archiving names its effect on the request. Pure props: the page keeps the state.

/** What a dialog's action answers: it went through, or the API's words for why not (shown in the dialog). */
type Outcome = { ok: true } | { ok: false; message: string }

export const CHANNEL_OPTIONS = (job: Party) => [
  { value: "text", label: "Text", disabled: !job.phone, reason: "No mobile number on file" },
  { value: "email", label: "Email", disabled: !job.email, reason: "No email on file" },
  { value: "both", label: "Both", disabled: !job.phone || !job.email, reason: job.phone ? "No email on file" : "No mobile number on file" },
]
export const channelWords = (job: Party, c: Channel) => (c === "text" ? `by text at ${job.phone}` : c === "email" ? `by email at ${job.email}` : "by text and email")

/** The facts the customer's words are built from. */
export const factsOf = (job: Party, number: string, total: number, deposit?: number) => ({ first: job.first, service: job.service, address: job.street, total: money(total), ...(deposit ? { deposit: money(deposit) } : {}), number, link: quoteLink(number) })

export function Preview({ job, channel, text, subject, lead }: { job: Party; channel: Channel; text: string; subject: string; lead: string }) {
  return (
    <div className="flex flex-col gap-2 type-ui-small">
      <p className="text-muted-foreground">What {job.first} will {channel === "text" ? "read" : channel === "email" ? "get" : "read and get"}</p>
      {channel !== "email" && (
        <p data-slot="quote-preview" data-channel="text" className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-stone px-3 py-2">
          {text}
        </p>
      )}
      {channel !== "text" && (
        <div data-slot="quote-preview" data-channel="email" className="rounded-lg border border-border bg-stone p-3">
          <p className="font-semibold">{subject}</p>
          <p className="mt-1 text-muted-foreground">{lead}</p>
        </div>
      )}
    </div>
  )
}

const channelOf = (q: Party): Channel => (q.contact === "email" && q.email ? "email" : q.phone ? q.contact : "email")

// ------------------------------------------------------------------------------------------------------------------------------ Send a quote

export interface SendQuoteDialogProps {
  quote: QuoteRecord
  onClose: () => void
  /** `via: "none"` is "Send without notifying": the quote is Sent and no message goes out. The deposit is the one set in the quote editor. */
  onSend: (o: { via: Channel | "none"; deposit: { amount: number; percent?: number } | null }) => void | Outcome | Promise<void | Outcome>
  /** the live page: the API sends by text when the customer has a mobile number and by email otherwise, so there is no choice to draw */
  live?: boolean
}

/** The one channel the API uses for a quote: the customer's mobile, else their email. */
export const liveChannel = (q: Party): Channel => (q.phone ? "text" : "email")

export function SendQuoteDialog({ quote, onClose, onSend, live = false }: SendQuoteDialogProps) {
  const total = linesTotal(quote.lines)
  const [picked, setChannel] = useState<Channel>(channelOf(quote))
  const channel = live ? liveChannel(quote) : picked
  const result = depositOf(total, quote.depositDraft ?? { mode: "none", value: "" })
  const blocked = result.problem !== ""
  const facts = factsOf(quote, quote.id, total, result.amount ?? undefined)
  const deposit = result.amount ? `${quote.first} pays the ${money(result.amount)} deposit when approving.` : ""
  const sentence = `Send quote ${quote.id} for ${money(total)} to ${quote.first} ${channelWords(quote, channel)}. ${deposit} The lines are locked until you revise the quote.`.replace("  ", " ")
  const go = async (via: Channel | "none"): Promise<Outcome> => (await onSend({ via, deposit: result.amount ? { amount: result.amount, ...(result.percent ? { percent: result.percent } : {}) } : null })) ?? { ok: true }
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Send a quote"
      message={sentence}
      size="md"
      slot="send-quote-dialog"
      confirmDisabled={blocked}
      onConfirm={(v) => go(v === "quiet" ? "none" : channel)}
      renderConfirm={({ confirm, pending }) => <SplitButton label="Send the quote" onClick={() => confirm("send")} disabled={pending} menuLabel="More ways" menu={[{ label: `Send without telling ${quote.first}`, onSelect: () => confirm("quiet") }]} />}
    >
      <div className="flex flex-col gap-4 type-ui-small">
        {!live && (
          <div className="flex flex-col gap-2">
            <p className="font-medium">Send by</p>
            <SegmentedControl label="Send by" value={channel} onChange={(v) => setChannel(v as Channel)} options={CHANNEL_OPTIONS(quote)} />
          </div>
        )}
        <Preview job={quote} channel={channel} text={quoteText(facts)} subject={quoteSubject(facts)} lead={quoteLead(facts)} />
      </div>
    </ConfirmDialog>
  )
}

// ------------------------------------------------------------------------------------------------------------------------------ Remind

export interface QuoteReminderDialogProps {
  quote: QuoteRecord
  onClose: () => void
  onSend: (o: { via: Channel; line: string }) => void | Outcome | Promise<void | Outcome>
  /** the live page: the API picks the channel and sends the fixed words, so there is no channel to choose and no line to add */
  live?: boolean
}

/** "Send a quote reminder": the payment reminder's pattern. Text, Email or Both preselected from the contact preference, a fixed preview, one optional line, no "without notifying" caret. */
export function QuoteReminderDialog({ quote, onClose, onSend, live = false }: QuoteReminderDialogProps) {
  const [picked, setChannel] = useState<Channel>(channelOf(quote))
  const channel = live ? liveChannel(quote) : picked
  const [line, setLine] = useState("")
  const facts = factsOf(quote, quote.id, quote.total, quote.deposit?.amount)
  const add = line.trim()
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Send a quote reminder"
      message={`Send a reminder for quote ${quote.id} to ${quote.first} ${channelWords(quote, channel)}. Nothing else changes.`}
      confirmLabel="Send the reminder"
      size="md"
      slot="quote-reminder-dialog"
      onConfirm={async () => (await onSend({ via: channel, line: add })) ?? { ok: true }}
    >
      <div className="flex flex-col gap-3 type-ui-small">
        {!live && (
          <div className="flex flex-col gap-2">
            <p className="font-medium">Send by</p>
            <SegmentedControl label="Send by" value={channel} onChange={(v) => setChannel(v as Channel)} options={CHANNEL_OPTIONS(quote)} />
          </div>
        )}
        <Preview job={quote} channel={channel} text={`${quoteReminderText(facts)}${add ? ` ${add}` : ""}`} subject={quoteReminderSubject(facts)} lead={`${quoteReminderLead(facts)}${add ? ` ${add}` : ""}`} />
        {!live && (
          <FormRow label="Add a line" hint={`Optional. ${line.length} of ${REMINDER_LINE_MAX}`}>
            <Textarea value={line} maxLength={REMINDER_LINE_MAX} rows={2} onChange={(e) => setLine(e.target.value)} placeholder="A line after the words, if you want one" />
          </FormRow>
        )}
      </div>
    </ConfirmDialog>
  )
}

// ------------------------------------------------------------------------------------------------------------------------------ Revise

export function ReviseDialog({ quote, onClose, onRevise }: { quote: QuoteRecord; onClose: () => void; onRevise: () => void | Outcome | Promise<void | Outcome> }) {
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Revise this quote?"
      message={`Quote ${quote.id} is marked Replaced and a new Draft quote is made from it, so its lines can change. Its link will show that it was replaced. Nothing is sent to ${quote.first}.`}
      confirmLabel="Revise the quote"
      slot="revise-quote-dialog"
      onConfirm={async () => (await onRevise()) ?? { ok: true }}
    />
  )
}

// ------------------------------------------------------------------------------------------------------------------------------ Archive

/** Archive a quote with a reason. It names the effect on the request the quote came from (Hannah, Nov 22 2026: archiving a quote archives its request) and says nothing is sent. */
export function ArchiveQuoteDialog({ quote, onClose, onArchive }: { quote: QuoteRecord; onClose: () => void; onArchive: (reason: QuoteArchiveReason) => void | Outcome | Promise<void | Outcome> }) {
  const [reason, setReason] = useState<QuoteArchiveReason>(QUOTE_ARCHIVE_REASONS[0])
  const request = quote.requestId ? ` ${quote.first}'s request is archived too, with the same reason.` : ""
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Archive this quote?"
      message={`Archive quote ${quote.id} as ${reason}.${request} Nothing is sent to ${quote.first}.`}
      confirmLabel="Archive quote"
      destructive
      slot="archive-quote-dialog"
      onConfirm={async () => (await onArchive(reason)) ?? { ok: true }}
    >
      <FormRow label="Reason">
        <SelectField value={reason} onChange={(e) => setReason(e.target.value as QuoteArchiveReason)}>
          {QUOTE_ARCHIVE_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </SelectField>
      </FormRow>
    </ConfirmDialog>
  )
}

// ------------------------------------------------------------------------------------------------------------------------------ Mark approved by hand

export interface ApproveByHandProps {
  quote: QuoteRecord
  onClose: () => void
  /** `tell`: the customer is sent the approval message. A deposit recorded always gets a receipt. */
  onApprove: (o: { deposit?: { how: DepositHow; reference?: string }; tell: boolean }) => void | Outcome | Promise<void | Outcome>
}

const HOW: { value: DepositHow; label: string }[] = [
  { value: "check", label: "Check" },
  { value: "cash", label: "Cash" },
  { value: "venmo", label: "Venmo" },
]

/** Ryan marks the quote approved after a call. With a deposit he says how it was paid (check, cash or Venmo) and a receipt goes out; the customer is told only if he chooses. The job is made at this moment. */
export function ApproveByHandDialog({ quote, onClose, onApprove }: ApproveByHandProps) {
  const dep = quote.deposit?.amount
  const [how, setHow] = useState<DepositHow | "">("")
  const [ref, setRef] = useState("")
  const needs = Boolean(dep) && !how
  const refLabel = how === "check" ? "Check number" : how === "venmo" ? "Venmo handle" : ""
  const receipt = dep && how ? ` ${quote.first} gets a receipt for the ${money(dep)} by ${quote.contact === "email" ? "email" : "text"}.` : ""
  const sentence = dep ? `Mark quote ${quote.id} approved and record the ${money(dep)} deposit${how ? ` paid by ${how}` : ""}.${receipt}` : `Mark quote ${quote.id} approved. No deposit was set.`
  const go = async (tell: boolean): Promise<Outcome> => (await onApprove({ ...(dep && how ? { deposit: { how, ...(ref.trim() ? { reference: ref.trim() } : {}) } } : {}), tell })) ?? { ok: true }
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Mark this quote approved"
      message={`${sentence} A job is created, ready to schedule.`}
      size="md"
      slot="approve-by-hand-dialog"
      confirmDisabled={needs}
      onConfirm={(v) => go(v !== "quiet")}
      renderConfirm={({ confirm, pending }) => <SplitButton label={`Mark approved and tell ${quote.first}`} onClick={() => confirm("tell")} disabled={pending} menuLabel="More ways" menu={[{ label: `Mark approved without telling ${quote.first}`, onSelect: () => confirm("quiet") }]} />}
    >
      {dep ? (
        <div className="flex flex-col gap-3 type-ui-small">
          <FormRow label={`How was the ${money(dep)} deposit paid?`}>
            <SelectField value={how} onChange={(e) => (setHow(e.target.value as DepositHow | ""), setRef(""))}>
              <option value="">Choose how it was paid</option>
              {HOW.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
            </SelectField>
          </FormRow>
          {refLabel && (
            <FormRow label={refLabel} hint="Optional.">
              <Input value={ref} onChange={(e) => setRef(e.target.value)} autoComplete="off" placeholder={how === "check" ? "2210" : "@handle"} />
            </FormRow>
          )}
        </div>
      ) : null}
    </ConfirmDialog>
  )
}

export { LineDialog, type LineDialogProps } from "./LineDialog"
