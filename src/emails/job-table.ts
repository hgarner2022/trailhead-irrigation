// The small word helpers the money emails share (receipt, invoice, quote, purchase confirmation). The table itself is the summary part of the frame
// (`summary` in ./layout and `moneyBlock` in ./account-messages); what is left here is the wording. Sentence case throughout.
import { dollars, whoWithDay } from "./format"
import type { EmailLine } from "./types"

export const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/** "Friday, November 20, with Ryan" or just the day. */
export const doneWords = (day: string | null | undefined, who: string | null | undefined) => (day ? whoWithDay(day, who) : "")

/** The method in words and sentence case: "$145, Check". */
export const paidWords = (amount: number, how: string | null | undefined) => `${dollars(amount)}${how ? `, ${sentence(how)}` : ""}`

/** The lines of a message, or one line for a row queued before lines were carried: the service and what was paid. */
export function linesOf(d: { lines?: EmailLine[]; serviceName?: string; amount?: number }): EmailLine[] {
  return d.lines?.length ? d.lines : [{ name: d.serviceName ?? "Visit", amount: d.amount ?? 0 }]
}
