import { clockToMinutes } from "@/components/blocks/time-grid-model"

/** "9:00 am" to 540; "Any time", "Complete at 9:40 am" and anything else to null. The Schedule dialog's time words, as minutes into the day. */
export function startFromWords(text: string): number | null {
  if (/^done/i.test(text)) return null
  const m = /^(\d{1,2}):(\d{2}) (am|pm)$/.exec(text)
  if (!m) return null
  return clockToMinutes(`${String((Number(m[1]) % 12) + (m[3] === "pm" ? 12 : 0)).padStart(2, "0")}:${m[2]}`)
}
