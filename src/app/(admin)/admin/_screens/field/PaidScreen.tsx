"use client"

import { useState } from "react"
import { useDismissToast } from "@/components/blocks/UndoToast"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { CollectPayment } from "@/components/blocks/CollectPayment"
import { RecordFooter } from "@/components/blocks/RecordFooter"
import { FooterSlotContext } from "@/components/blocks/record-slot"
import { FieldChip, FieldHeader, OfflineBanner, PinnedBar } from "@/components/blocks/field"
import { money } from "@/lib/admin/format"
import { collectConfirm, type ConfirmFacts } from "../design/confirm-copy"
import { channelOf } from "@/lib/portal/channel-words"
import type { PayChoice } from "@/lib/money/collect"
import type { FieldStop } from "./field-model"
import { fieldPlan } from "./field-pay"
import { SellAtDoor } from "./SellAtDoor"
import { FieldShell } from "./FieldShell"

// "How is this paid?" right after Mark complete: the office's own block (`CollectPayment`, the same words, order and plan as the visit panel), at the phone's size with its one button pinned in the bar. The amount is the visit's lines:
// when nothing has priced it the office's "Amount received" is asked, and a check, Venmo or cash may be less than what is unpaid (a partial payment). A card that did not go through says so and is not offered again. Once it
// has gone through the block says "Paid, Venmo" and who got the receipt, and the next visit is one press away (Close opens it; it never opens itself).

type Answer = { ok: true } | { ok: false; message: string }

export interface PaidScreenProps {
  stop: FieldStop
  declined?: boolean
  /** the way chosen, its reference (a check number, a Venmo handle) and, for a partial payment, the amount */
  onPay?: (choice: PayChoice, reference?: string, opts?: { amount?: number; notify?: boolean }) => Promise<Answer>
  onLater?: () => void
  next?: Pick<FieldStop, "street" | "service">
  onNext?: () => void
  onClose?: () => void
  /** selling at the door again, once it is paid */
  onNewJob?: () => void
  onNewQuote?: () => void
  /** the customer's first name's facts for the effect lines; the stop's own when left out */
  facts?: ConfirmFacts
  /** no signal: the banner, and the card's Charge button is off up front (a card charge is never queued) */
  offline?: { waiting: number }
  backLabel?: string
}

const ok = async (): Promise<Answer> => ({ ok: true })

export function PaidScreen({ stop, declined = false, onPay = ok, onLater, next, onNext, onClose, onNewJob, onNewQuote, facts, offline, backLabel = "Today" }: PaidScreenProps) {
  const plan = fieldPlan(stop, declined)
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [settled, setSettled] = useState(false)
  const dismiss = useDismissToast()
  const confirm: ConfirmFacts = facts ?? { first: stop.firstName, channel: channelOf({ phone: stop.phone }) ?? "email", service: stop.service.toLowerCase(), amount: money(plan.amount), phone: "", address: stop.street, dueOn: "", ...(plan.cardWords ? { cardWords: plan.cardWords } : {}) }
  const fact = { ...confirm, amount: money(plan.amount), ...(plan.cardWords ? { cardWords: plan.cardWords } : {}) }
  const header = <FieldHeader title={stop.street} line={`${stop.customer} · ${stop.service}`} back={onClose ? { label: backLabel, onBack: onClose } : undefined} status={<FieldChip tone="good">Complete</FieldChip>} />
  const finish = () => (next ? onNext?.() : onClose?.())
  return (
    <FooterSlotContext.Provider value={{ element: el, setElement: setEl }}>
      <FieldShell
        banner={offline && <OfflineBanner waiting={offline.waiting} />}
        header={header}
        bar={
          <PinnedBar>
            <RecordFooter slot />
          </PinnedBar>
        }
      >
        {!settled && (
          <>
            <SectionHeading level={2} size="card">How is this paid?</SectionHeading>
            <section aria-label="What is unpaid" className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4">
              <p className="type-admin-figure text-navy">{plan.amount > 0 ? money(plan.amount) : "No price yet"}</p>
              <p className="type-admin-body text-muted-foreground">{stop.service}</p>
            </section>
          </>
        )}
        <CollectPayment
          look="list"
          plan={plan}
          summary=""

          firstName={stop.firstName}
          partial
          offline={Boolean(offline)}
          onCharge={() => onPay("card")}
          onRecord={({ method, reference, amount, notify }) => onPay(method, reference, { ...(amount ? { amount } : {}), ...(notify === false ? { notify: false } : {}) })}
          onInvoice={() => onPay("invoice")}
          onLater={() => (onLater?.())}
          onClose={finish}
          onSettled={() => (setSettled(true), dismiss())}
          paidAmount={money(plan.amount)}
          receiptChannel={stop.phone ? "text" : "email"}
          closeLabel={next ? `Next visit: ${next.street}` : "Close"}
          confirmFor={(o, ref) => collectConfirm(o.value, fact, ref)}
        />
        {settled && <SellAtDoor onNewJob={onNewJob} onNewQuote={onNewQuote} />}
        {settled && next && (
          <section aria-label="Next visit" className="flex flex-col gap-0.5 rounded-lg border border-border bg-card p-4">
            <h2 className="type-admin-meta text-muted-foreground">Next visit</h2>
            <p className="type-admin-card text-navy">{next.street}</p>
            <p className="type-admin-body">{next.service}</p>
          </section>
        )}
      </FieldShell>
    </FooterSlotContext.Provider>
  )
}
