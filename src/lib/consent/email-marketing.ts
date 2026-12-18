import "server-only"
import { desc, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { recordEvent } from "@/lib/events/record"

// "Tips and offers by email": the ONE switch a customer has (Dec 15 2026; CLAUDE.md "Consent (Nov 25 2026)"). It is the `email` channel of the newest consent row. Turning it on or off,
// in the account's Details or by the Unsubscribe link in a marketing email, appends one `consent` row (source `account`, the note says which) and one `consent` event; the office recording
// what the customer told them (the Customer page's Consent card, Dec 17 2026) is the third door, source `admin`, note "office: <how they said it>". It never
// touches the other channel or the texts: the new row copies the newest row's terms and its other channels, and the STOP state is read from the newest `reply` row, which this never writes.
// Idempotent: a customer already in the state asked for gets no new row.

export type EmailMarketingHow = "account switch" | "unsubscribe link" | "office"

export interface EmailMarketingChange {
  organizationId: string
  customerId: string
  on: boolean
  how: EmailMarketingHow
  /** the office recording what the customer said (the Customer page's Consent card): source `admin`, with the office's line; the customer's own doors are source `account` */
  office?: { note?: string }
  /** the event's `who`: "customer" for the customer's own action */
  who: string
  now: Date
}

/** Whether the customer's newest consent row has email marketing on. A customer with no consent row has none. */
export async function emailMarketingOn(db: Database, customerId: string): Promise<boolean> {
  const [newest] = await db.select().from(s.consent).where(eq(s.consent.customerId, customerId)).orderBy(desc(s.consent.recordedAt), desc(s.consent.id)).limit(1)
  return Boolean(newest?.marketingOptIn && newest.marketingChannels.includes("email"))
}

/** Records the change. Returns whether a row was written (false: the customer was already in that state). */
export async function setEmailMarketing(db: Database, c: EmailMarketingChange): Promise<{ changed: boolean }> {
  const [newest] = await db.select().from(s.consent).where(eq(s.consent.customerId, c.customerId)).orderBy(desc(s.consent.recordedAt), desc(s.consent.id)).limit(1)
  const had = newest?.marketingChannels ?? []
  const wasOn = Boolean(newest?.marketingOptIn && had.includes("email"))
  if (wasOn === c.on) return { changed: false }
  const channels = c.on ? [...had.filter((x) => x !== "email"), "email" as const] : had.filter((x) => x !== "email")
  const [row] = await db
    .insert(s.consent)
    .values({
      organizationId: c.organizationId,
      customerId: c.customerId,
      termsVersion: newest?.termsVersion ?? null,
      termsAcceptedAt: newest?.termsAcceptedAt ?? null,
      marketingOptIn: channels.length > 0,
      marketingChannels: channels,
      source: c.office ? "admin" : "account",
      note: c.office?.note ? `${c.how}: ${c.office.note}` : c.how,
      recordedAt: c.now,
    })
    .returning()
  await recordEvent(db, { organizationId: c.organizationId, about: "customer", aboutId: c.customerId, customerId: c.customerId, kind: "consent", detail: { marketingOptIn: row!.marketingOptIn, marketingChannels: row!.marketingChannels, source: row!.source, how: c.how }, who: c.who, at: c.now })
  return { changed: true }
}
