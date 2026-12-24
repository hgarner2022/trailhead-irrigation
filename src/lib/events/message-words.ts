// What a message is called in a story line, "Text sent: day-before reminder", for a `message_log` row (`timelineOf`) and for the `message.sent` event (`eventWords`) alike.
export const MESSAGE_KIND_WORDS: Record<string, string> = {
  "purchase-confirmation": "purchase confirmation",
  "date-set": "date set",
  "date-moved": "date moved",
  "day-before": "day-before reminder",
  "date-confirm": "date confirmation",
  receipt: "receipt",
  refund: "refund receipt",
  invoice: "invoice",
  "invoice-reminder": "invoice reminder",
  quote: "quote",
  "quote-reminder": "quote reminder",
  "quote-approved": "quote approved",
  "card-failed": "card didn't go through",
  "card-expiring": "card expiring",
  cancelled: "cancellation",
  "visit-cancelled": "visit canceled",
  "visit-cancelled-by-us": "visit canceled by us",
  renewal: "renewal",
  note: "message from the office",
}

export const messageWords = (channel: string, said: string, kind: string): string => `${channel === "sms" ? "Text" : "Email"} ${said}: ${MESSAGE_KIND_WORDS[kind] ?? kind.replace(/-/g, " ")}`
