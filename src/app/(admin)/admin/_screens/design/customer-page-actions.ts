// The customer page's header actions, pure (docs/plans/2026-11-30-panels-to-pages-plan.md, table 1, "Footer actions"). What is live today: New job,
// Send a message, Call (the shipped panel's `tel:` button), Edit, Sell a Season Pass, Send card link and Archive customer (Dec 16 2026, `canArchive`). What has no backend yet stays behind `unbuilt`
// (decision 2): Merge; Delete customer is live since Dec 17 2026 (`canDelete`, `customers.delete`, still only while nothing has happened); New quote is live since Dec 16 2026 (a technician has it too: they may quote a customer they see); Collect payment is live since
// Dec 17 2026 (`canCollect`: the open invoice or the oldest complete, unpaid job, never for a technician).

export type CustomerDialog = "archive" | "message" | "collect" | "card-link" | "refund" | "remind" | "edit" | "merge" | "delete" | "new-job" | "sell-pass" | null

export interface HeaderAct {
  label: string
  href?: string
  /** the dialog the button opens */
  dialog?: CustomerDialog
}

export interface CustomerHeaderFacts {
  id: string
  /** the `tel:` address of the customer's phone, when there is one */
  telHref?: string
  unpaid: boolean
  hasPass: boolean
  archived: boolean
  untouched: boolean
  unbuilt?: boolean
  readOnly?: boolean
  /** a technician: no Edit, no card link, no Collect payment, no Merge, Archive or Delete (Dec 3 2026: the money and the record belong to the office) */
  tech?: boolean
  /** the live admin: New job and Sell a Season Pass open the New job sheet on the page, the message is the live text, New quote opens the Quotes list's sheet with this customer (`quotes.create`), and Send card link needs the card-link action (`customers.sendCardUpdateLink`, any customer) or a pass (`canCardLink`) */
  live?: boolean
  canCardLink?: boolean
  /** the live admin has Delete customer behind it (`customers.delete`); offered, as in the prototype, only while `untouched` */
  canDelete?: boolean
  /** the live admin has Archive customer behind it (`customers.archive`) */
  canArchive?: boolean
  /** the live admin has something to collect and the action behind it (`payments.record` on that job, Dec 17 2026) */
  canCollect?: boolean
}

export interface CustomerHeader {
  primary: HeaderAct
  secondary: [HeaderAct] | [HeaderAct, HeaderAct]
  more: HeaderAct[]
  destructive?: HeaderAct
}

/** The header's buttons; null for a technician, who reads the page and acts from their own visit. */
export function customerHeader(f: CustomerHeaderFacts): CustomerHeader | null {
  if (f.readOnly) return null
  const message: HeaderAct = { label: f.live ? "Send a text" : "Send a message", dialog: "message" }
  const call: HeaderAct | undefined = f.telHref ? { label: "Call", href: f.telHref } : undefined
  const collect: HeaderAct | undefined = (f.unbuilt || f.canCollect) && f.unpaid && !f.tech ?{ label: "Collect payment", dialog: "collect" } : undefined
  const second = collect ?? call
  const secondary: CustomerHeader["secondary"] = second ? [message, second] : [message]
  // A pass renews itself, so a holder has no sell action at all; one whose pass was canceled or is over holds none and may buy again.
  const sell: HeaderAct[] = f.hasPass ? [] : [f.live ? { label: "Sell a Season Pass", dialog: "sell-pass" as const } : { label: "Sell a Season Pass", href: `/admin/jobs?new=1&customer=${f.id}&service=season-pass` }]
  const more: HeaderAct[] = [
    ...(f.tech ? [] : [{ label: "Edit", dialog: "edit" as const }]),
    ...(f.unbuilt || f.live ? [{ label: "New quote", href: `/admin/quotes?new=1&customer=${f.id}` }] : []),
    ...sell,
    ...(f.tech || (f.live && !f.canCardLink) ? [] : [{ label: "Send card link", dialog: "card-link" as const }]),
    // Collect payment took the Call's place beside Send a message: Call stays one menu away
    ...(collect && call ? [call] : []),
    ...(f.unbuilt && !f.tech ? [{ label: "Merge", dialog: "merge" as const }] : []),
    ...((f.unbuilt || f.canArchive) && !f.tech && !f.archived ? [{ label: "Archive customer", dialog: "archive" as const }] : []),
  ]
  return {
    primary: f.live ? { label: "New job", dialog: "new-job" } : { label: "New job", href: `/admin/jobs?new=1&customer=${f.id}` },
    secondary,
    more,
    destructive: (f.unbuilt || f.canDelete) && f.untouched && !f.tech ? { label: "Delete customer", dialog: "delete" } : undefined,
  }
}
