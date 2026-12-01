// Needs action in the field (Dec 1 2026, parity matrix N1 and N3): the office's own list (`NeedsAttention`, the rows Home works out in `src/lib/admin/shape.ts`) on My day, and the Inbox IS this list (Hannah's decision (d): no
// separate bell). A person sees only the rows about their own visits. The words are the office's: "X's fall blowout on Nov 12 is late" (the office's "Late jobs" row) and "X's repair is done, $145 unpaid";
// a card that is on file is charged by a press, so its row is "Card not charged ...", never "unpaid". Pure.
import { shortDate } from "@/lib/admin/format"
import type { Attention } from "@/lib/admin/types"
import { isPastWindow, type FieldStop } from "./field-model"

const WORDS: Record<string, string> = { "Spring turn-on": "spring turn-on", "Fall blowout": "fall blowout", Repair: "repair", "Mid-season inspection": "inspection" }
const word = (service: string) => WORDS[service] ?? "visit"
/** The time a row has waited from: the stop's day at its window end (or noon), Mountain (UTC minus 7 in November). */
const instant = (day: string, minutes: number | null) => {
  const m = minutes ?? 720
  return `${day}T${String(Math.floor(m / 60) + 7).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00Z`
}

export function needsOf(stops: readonly FieldStop[], nowMinutes: number, today: string): Attention[] {
  const rows: Attention[] = []
  for (const s of stops) {
    if ((s.day === today && isPastWindow(s, nowMinutes)) || (s.day < today && !s.done)) {
      rows.push({ kind: "not-closed", key: s.id, visitId: s.id, message: `${s.firstName}'s ${word(s.service)} on ${shortDate(s.day)} is late`, since: instant(s.day, s.ends) })
    }
    if (s.done && s.money === "owed") {
      const message = s.card ? `Card not charged for ${s.firstName}'s ${word(s.service)}, $${s.price} unpaid` : `${s.firstName}'s ${word(s.service)} is done, $${s.price} unpaid`
      rows.push({ kind: s.card ? "charge-not-pressed" : "owed", key: s.id, visitId: s.id, ...(s.card ? { amount: s.price } : {}), message, since: instant(s.day, s.ends) })
    }
  }
  return rows
}
