"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { PageHeader } from "@/components/blocks/PageHeader"
import { receiptText, type ReceiptFacts, type Way } from "@/app/_flows/walkthrough/receipt-data"
import { customerPage } from "./data"
import { EmailFrame, ReceiptPage, TextBubble } from "@/app/_flows/walkthrough/ReceiptViews"

// The receipt in the admin walkthrough (Hannah, Nov 19 2026: "so we can see what it looks like to the user"): after a payment a toast offers
// "View the receipt"; the Payments row's Receipt icon opens the receipt page as the customer sees it; a Receipt (or refund) row in Messages opens
// the text bubble or the rendered email. The pages draw their own toasts and tables, so the prototype reads what they wrote: the toast's words say
// the method, and the first Payments row says the reference (a check number, a Venmo handle). Nothing here edits a page component.

/** The first name of the customer whose record the receipt belongs to: the walk provides it from the record that is open (or was, when the receipt page itself is). */
export const ReceiptOwner = createContext("the customer")

/** The id of the customer whose record the receipt belongs to (the walk provides it beside their first name). */
export const ReceiptOwnerId = createContext<string | undefined>(undefined)

export interface Paid {
  way: Way
  ref?: string
  /** the Payments row the receipt was opened from (its href's id), when there is one */
  id?: string
}

/**
 * Whose receipt it is, in the office's own world: the customer's name and street, and the payment row's service, amount and day (Dec 4 2026: every receipt named Andrea,
 * 480 Briggs St and Apr 14 2027, whichever customer's payment it was). The row is the one the receipt link sat on; a Messages row has none, so it is the newest payment (a refund's, the payment it reversed).
 */
export function factsFor(ownerId: string | undefined, paid: Paid): ReceiptFacts | undefined {
  const page = ownerId ? customerPage(ownerId) : null
  if (!page) return undefined
  const rows = page.billing.payments
  const byId = paid.id ? rows.find((r) => r.id === paid.id) : undefined
  const row = byId ?? (paid.way === "refund" ? rows.find((r) => r.refund) : rows.find((r) => !r.refund)) ?? rows[0]
  const [street, rest] = page.address
  const address = `${street}, ${rest.replace(/, CO$/, "")}`
  if (!row) return { customerName: page.name, address }
  const base = row.refund ? rows.find((r) => r.id === row.refundOf) ?? row : row
  return { id: row.receipt.replace(/^R-/, ""), customerName: page.name, address, jobName: base.jobName, amount: Math.abs(Number(row.amount.replace(/[^0-9.]/g, ""))), paidOn: row.sortDay }
}

/** "Check #2210", "Venmo @andrea-d", "Visa ending 4242", "Cash" and "Refunded" in any words a page used, as a method and a reference. */
export function paidFrom(text: string): Paid {
  if (/refund/i.test(text)) return { way: "refund" }
  if (/venmo/i.test(text)) return { way: "venmo", ref: /@[\w-]+/.exec(text)?.[0] }
  if (/check/i.test(text)) return { way: "check", ref: /#?(\d{3,})/.exec(text.replace(/\bNov\s*\d+/gi, ""))?.[1] }
  if (/cash/i.test(text)) return { way: "cash" }
  return { way: "card" }
}

/** The toast's words that mean a payment (or a refund) was just made: "Charged $145 to Visa ending 4242", "Recorded a $145 check", "Refunded $145". */
export const isPaymentToast = (text: string) => /^(Charged \$|Recorded (a )?\$|Refunded \$)/.test(text.trim())

/** The method of the newest row of the page's Payments table (the one a payment just added), when it has one. */
export function newestPayment(root: ParentNode = document): Paid | null {
  const row = [...root.querySelectorAll("table")].find((t) => /Method/.test(t.querySelector("thead")?.textContent ?? ""))?.querySelector("tbody tr")
  return row ? paidFrom(row.textContent ?? "") : null
}

/** After a payment the page's toast is replaced by this one: the fact, who gets the receipt (the first name of the customer whose page it was, read when the toast comes) and how, and the way to see it. */
export function useReceiptToast(firstName: () => string): { toast: { text: string; paid: Paid } | null; clear: () => void } {
  const [toast, setToast] = useState<{ text: string; paid: Paid } | null>(null)
  useEffect(() => {
    const look = (node: Node) => {
      if (!(node instanceof HTMLElement)) return
      const el = node.matches("[data-slot=toast]") ? node : node.querySelector("[data-slot=toast]")
      const said = el?.textContent ?? ""
      if (el instanceof HTMLElement && isPaymentToast(said)) {
        el.style.display = "none"
        const paid = paidFrom(said)
        setToast({ paid: { ...paid, ref: newestPayment()?.ref ?? paid.ref }, text: `${paid.way === "refund" ? "Refunded" : "Recorded"}. ${firstName()} gets a receipt by text.` })
      }
    }
    const ro = new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach(look)))
    ro.observe(document.body, { childList: true, subtree: true })
    return () => ro.disconnect()
  }, [firstName])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 8000)
    return () => clearTimeout(t)
  }, [toast])
  return { toast, clear: () => setToast(null) }
}

export function ReceiptToast({ text, onView }: { text: string; onView: () => void }) {
  return (
    <div role="status" aria-live="polite" data-slot="receipt-toast" className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[70] mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white shadow-lg md:inset-x-auto md:left-1/2 md:-translate-x-1/2">
      <span>{text}</span>
      <Button type="button" size="compact" variant="secondary" className="shrink-0" onClick={onView}>View the receipt</Button>
    </div>
  )
}

/** The receipt page as the customer would see it, under a line that says so. */
export function ReceiptRoute({ id, onBack }: { id: string; onBack: () => void }) {
  const owner = useContext(ReceiptOwner)
  const ownerId = useContext(ReceiptOwnerId)
  const [way, ref, payId] = id.split("|") as [Way, string | undefined, string | undefined]
  return (
    <div data-slot="walkthrough-receipt">
      <PageHeader title="Receipt" context={`As ${owner} sees it`} actions={<Button size="touch" type="button" variant="outline" onClick={onBack}>Back</Button>} />
      <div className="rounded-lg border border-border bg-cream">
        <ReceiptPage way={way} reference={ref || undefined} facts={factsFor(ownerId, { way, id: payId || undefined })} />
      </div>
    </div>
  )
}

/** A Receipt row of Messages opened: the text bubble, or the email rendered. */
export function MessageView({ channel, paid, onClose }: { channel: "text" | "email"; paid: Paid; onClose: () => void }) {
  const owner = useContext(ReceiptOwner)
  const facts = factsFor(useContext(ReceiptOwnerId), paid)
  return (
    <ConfirmDialog open onOpenChange={(o) => !o && onClose()} title={paid.way === "refund" ? "Refund notice" : "Receipt"} message={channel === "text" ? `The text ${owner} got` : `The email ${owner} got`} actions="none" size="md" slot="receipt-message">
      {channel === "text" ? <TextBubble body={receiptText(paid.way, facts)} /> : <EmailFrame way={paid.way} reference={paid.ref} height={420} facts={facts} />}
      <Button size="touch" type="button" variant="outline" className="self-end" onClick={onClose}>Close</Button>
    </ConfirmDialog>
  )
}
