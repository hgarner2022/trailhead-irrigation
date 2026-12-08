// The customer page's header actions, pure (docs/plans/2026-11-30-panels-to-pages-plan.md, table 1, "Footer actions"). What is live today: New job,
// Send a message, Call (the shipped panel's `tel:` button), Edit, Sell a Season Pass and Send card link. What has no backend yet stays behind `unbuilt`
// (decision 2): Collect payment from the customer, New quote, Merge, Archive customer and Delete customer. A technician has no header actions.

export type CustomerDialog = "archive" | "message" | "collect" | "card-link" | "refund" | "remind" | "edit" | "merge" | "delete" | null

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
  const message: HeaderAct = { label: "Send a message", dialog: "message" }
  const call: HeaderAct | undefined = f.telHref ? { label: "Call", href: f.telHref } : undefined
  const collect: HeaderAct | undefined = f.unbuilt && f.unpaid && !f.tech ? { label: "Collect payment", dialog: "collect" } : undefined
  const second = collect ?? call
  const secondary: CustomerHeader["secondary"] = second ? [message, second] : [message]
  // A pass renews itself, so a holder has no sell action at all.
  const sell: HeaderAct[] = f.hasPass ? [] : [{ label: "Sell a Season Pass", href: `/admin/jobs?new=1&customer=${f.id}&service=season-pass` }]
  const more: HeaderAct[] = [
    ...(f.tech ? [] : [{ label: "Edit", dialog: "edit" as const }]),
    ...(f.unbuilt ? [{ label: "New quote", href: `/admin/quotes?new=1&customer=${f.id}` }] : []),
    ...sell,
    ...(f.tech ? [] : [{ label: "Send card link", dialog: "card-link" as const }]),
    // Collect payment took the Call's place beside Send a message: Call stays one menu away
    ...(collect && call ? [call] : []),
    ...(f.unbuilt && !f.tech ? [{ label: "Merge", dialog: "merge" as const }, ...(f.archived ? [] : [{ label: "Archive customer", dialog: "archive" as const }])] : []),
  ]
  return {
    primary: { label: "New job", href: `/admin/jobs?new=1&customer=${f.id}` },
    secondary,
    more,
    destructive: f.unbuilt && f.untouched && !f.tech ? { label: "Delete customer", dialog: "delete" } : undefined,
  }
}
