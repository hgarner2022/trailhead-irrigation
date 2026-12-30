import type { InvoiceLine } from "./invoice"

/** What an invoice is for, as a phrase after "the": "repair", "repair and spring turn-on", "services" when there are more than two. */
export function billName(lines: readonly Pick<InvoiceLine, "name">[]): string {
  // what was already paid comes off as a line of its own (`invoices.send`): it is not work, so it names nothing
  const names = [...new Set(lines.filter((l) => l.name !== "Payments received").map((l) => l.name.toLowerCase()))]
  return names.length === 1 ? names[0]! : names.length === 2 ? `${names[0]} and ${names[1]}` : "services"
}
