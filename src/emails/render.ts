// The registry from a message kind and its arguments to the email (subject, text, HTML). Every kind a customer or the office
// can get is here; `renderEmail` is what the sender calls at send time, so nothing is rendered until it goes out.
import { cancelledEmail, cardExpiringEmail, cardFailedEmail, receiptEmail, refundEmail, visitCancelledEmail, canceledByUsEmail } from "./account-messages"
import { adminAlertEmail, bookingConfirmationEmail, notClosedCrewEmail } from "./booking-and-staff"
import { dateConfirmEmail, dateMovedEmail, dateSetEmail, dayBeforeEmail } from "./date-messages"
import { quoteApprovedEmail, quoteEmail, quoteReminderEmail } from "./quote"
import { invoiceEmail, invoiceReminderEmail } from "./invoice"
import type { Overrides } from "./editable"
import { purchaseConfirmationEmail } from "./purchase-confirmation"
import { plainEmail, type PlainData } from "./plain"
import type { RenderedEmail } from "./types"
import type { Company } from "./format"

export type { RenderedEmail }

type Template = (data: never, options?: { templates?: Overrides }) => RenderedEmail

export const EMAIL_TEMPLATES = {
  "purchase-confirmation": purchaseConfirmationEmail,
  "booking-confirmation": bookingConfirmationEmail,
  "date-set": dateSetEmail,
  "date-moved": dateMovedEmail,
  "day-before": dayBeforeEmail,
  "date-confirm": dateConfirmEmail,
  receipt: receiptEmail,
  refund: refundEmail,
  invoice: invoiceEmail,
  "invoice-reminder": invoiceReminderEmail,
  quote: quoteEmail,
  "quote-reminder": quoteReminderEmail,
  "quote-approved": quoteApprovedEmail,
  "card-failed": cardFailedEmail,
  "card-expiring": cardExpiringEmail,
  cancelled: cancelledEmail,
  "visit-cancelled": visitCancelledEmail,
  "visit-cancelled-by-us": canceledByUsEmail,
  "not-closed-crew": notClosedCrewEmail,
  "admin-alert": adminAlertEmail,
} satisfies Record<string, Template>

export type EmailKind = keyof typeof EMAIL_TEMPLATES

/** A row queued before this wording carries `passUrl`, and may lack the address, the service or the season; read it so it still renders. */
function current(data: Record<string, unknown>): Record<string, unknown> {
  if (typeof data.origin !== "string") return data
  const out: Record<string, unknown> = { ...data }
  // An empty one is meant: the reader is not the customer on file, so nothing links to the account (src/lib/messaging/booker.ts).
  if (out.accountUrl === undefined) out.accountUrl = `${data.origin}/account`
  // A receipt queued before the service and the address were carried: the visit's name stands in, and the rows that need the rest are left out.
  if (!out.serviceName && typeof out.visitName === "string" && out.amount !== undefined && out.card !== undefined) out.serviceName = out.visitName
  if (out.amount !== undefined && out.card !== undefined && !out.serviceName) out.serviceName = "visit"
  return out
}

/**
 * Null for a kind with no template or a row with no stored arguments (an older plain-text row): the sender then uses the row's own subject and body. `templates` is what the office saved in Settings › Messages,
 * `company` the business's details (Settings, Company settings), laid on the data when it renders and never stored on the row, so a change applies to every email sent after it; absent reads the seed. `bookPath` is where Book Online goes
 * (`emailBookPath`, the one booking helper behind APP_BOOKING_LINKS), laid on the same way; absent reads today's link.
 */
export function renderEmail(kind: string, data: Record<string, unknown> | null, templates?: Overrides, company?: Company, bookPath?: string): RenderedEmail | null {
  const template = (EMAIL_TEMPLATES as Record<string, Template | undefined>)[kind]
  const withCompany = data && (company || bookPath) ? { ...data, ...(company ? { company } : {}), ...(bookPath ? { bookPath } : {}) } : data
  // A text with no email twin (on my way, the office's free text) that went by email while texts were paused carries its own words.
  if (!template && withCompany && typeof withCompany.plainBody === "string") return plainEmail(withCompany as unknown as PlainData)
  return template && withCompany ? template(current(withCompany) as never, { templates }) : null
}
