// The two-weeks-out message is a reminder of a day the customer already has. When the day was set or moved only days before (a visit scheduled about two weeks ahead), the Day set or
// Day moved message already said it, so the reminder would tell the customer nothing new (customer journeys audit, finding 21; Nov 30 2026). The rule: skip the two-weeks-out
// message when a Day set or Day moved message for the visit was made less than seven days before the two-weeks-out send. A message that failed or was skipped told no one and
// does not count. The day-before message is unchanged. Pure, so the rule is tested on its own.

/** How recent a Day set or Day moved message must be for the two-weeks-out message to be left out. */
export const RECENT_DAY_MESSAGE_DAYS = 7

/** The messages that tell a customer their visit's day. */
export const DAY_MESSAGE_KINDS: readonly string[] = ["date-set", "date-moved"]

const NOT_TOLD = ["failed", "skipped"]

export interface DayMessage {
  kind: string
  status: string
  createdAt: Date
}

/** True when the customer was told the visit's day less than seven days before `now`, so the two-weeks-out message is skipped. */
export function dayToldRecently(messages: readonly DayMessage[], now: Date): boolean {
  const since = now.getTime() - RECENT_DAY_MESSAGE_DAYS * 86_400_000
  return messages.some((m) => DAY_MESSAGE_KINDS.includes(m.kind) && !NOT_TOLD.includes(m.status) && m.createdAt.getTime() > since)
}
