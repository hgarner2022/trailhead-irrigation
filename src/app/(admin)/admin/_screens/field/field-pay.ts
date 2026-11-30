// "Paid?" for the field, pure: the visit panel's own plan (`collectPlan`) for one stop, and the words a payment leaves, so the field screen offers
// exactly the ways the office offers, in the same order and words (the card on file first and chosen, then check, Venmo and cash, an invoice,
// Pay later only with no card; a Season Pass with a card reads "Charge the card as agreed" with the cash ways behind "Paid another way").
// Nothing here moves money.
import { collectPlan, paidWords, receiptLine, type CollectPlan, type PayChoice } from "@/lib/money/collect"
import type { FieldStop } from "./field-model"

/** The plan for a stop that was just marked done: the whole price is unpaid. `declined` is the card's last try that did not go through. */
export function fieldPlan(stop: Pick<FieldStop, "price" | "card" | "isPass">, declined = false): CollectPlan {
  return collectPlan({
    amount: stop.price,
    ...(stop.card ? { card: { brand: stop.card.brand, last4: stop.card.last4 } } : {}),
    isPass: stop.isPass,
    invoiceOpen: false,
    canInvoice: !stop.isPass,
    declined,
    charging: false,
    cardChargeable: true,
    dueDays: 14,
  })
}

const METHOD: Partial<Record<PayChoice, string>> = { card: "card_on_file", check: "check", venmo: "venmo", cash: "cash" }

/** What the screen says once the choice has gone through: "Paid, Venmo" and "Receipt emailed to Amy.", or "Invoice sent" and who got the link. Pay later says nothing. */
export function settledWords(choice: PayChoice, firstName: string): { title: string; line: string } | null {
  if (choice === "invoice") return { title: "Invoice sent", line: `A pay link went to ${firstName}.` }
  const method = METHOD[choice]
  return method ? { title: paidWords(method), line: receiptLine(firstName) } : null
}

/** The chips that are long sentences take a whole row; check, Venmo and cash share one. */
export const isWide = (choice: PayChoice) => !["check", "venmo", "cash"].includes(choice)
