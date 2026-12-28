// The advance reminder ("A week before") is a reminder of a day the customer already has. How many days before the visit it goes is a setting
// (`settings.visitReminder.daysBefore`, 7 until saved; Hannah, Dec 28 2026: "2 weeks seems too long", it was 14; on no Settings screen until she gives its label). When the day
// was set or moved only days before, the Day set or Day moved message already said it, so the reminder would tell the customer nothing new (customer journeys audit, finding 21;
// Nov 30 2026). The rule: skip the reminder when a Day set or Day moved message for the visit was made within half the reminder's lead (3 days at a week, 7 at two weeks) before
// the send. A message that failed or was skipped told no one and does not count. The day-before message is unchanged. Pure, so the rule is tested on its own.

/** How many days before the visit the advance reminder goes, until Settings holds another number. */
export const DEFAULT_REMINDER_DAYS = 7

export interface VisitReminderSettings {
  daysBefore: number
}

/** The saved number of days (a whole number, 2 to 30), else the default. */
export function reminderDaysOf(settings: { visitReminder?: Partial<VisitReminderSettings> } | null | undefined): number {
  const n = settings?.visitReminder?.daysBefore
  return typeof n === "number" && Number.isInteger(n) && n >= 2 && n <= 30 ? n : DEFAULT_REMINDER_DAYS
}

/** How recent a Day set or Day moved message must be for the reminder to be left out: half the reminder's lead, in whole days. */
export const recentDayMessageDays = (reminderDays: number = DEFAULT_REMINDER_DAYS) => Math.floor(reminderDays / 2)

/** The messages that tell a customer their visit's day. */
export const DAY_MESSAGE_KINDS: readonly string[] = ["date-set", "date-moved"]

const NOT_TOLD = ["failed", "skipped"]

export interface DayMessage {
  kind: string
  status: string
  createdAt: Date
}

/** True when the customer was told the visit's day within half the reminder's lead before `now`, so the reminder is skipped. */
export function dayToldRecently(messages: readonly DayMessage[], now: Date, reminderDays: number = DEFAULT_REMINDER_DAYS): boolean {
  const since = now.getTime() - recentDayMessageDays(reminderDays) * 86_400_000
  return messages.some((m) => DAY_MESSAGE_KINDS.includes(m.kind) && !NOT_TOLD.includes(m.status) && m.createdAt.getTime() > since)
}
