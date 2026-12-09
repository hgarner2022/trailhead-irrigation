import "server-only"
import { eq } from "drizzle-orm"
import { db } from "@/db"
import * as s from "@/db/schema"
import { verifyToken } from "@/lib/messaging/tokens"

/**
 * The quote a link opens: `/quote/<number>?token=`. The number is the address and the token, signed over the quote's id (`quoteUrl`), is the only credential, so a number with a
 * wrong, missing or another quote's token opens nothing. Numbers are unique per organization, so each quote of that number is checked and only the one the token was signed for answers.
 * Null for anything that does not verify; the caller says nothing more than "not found".
 */
export async function resolveQuoteLink(number: string, token: string | null | undefined): Promise<{ id: string } | null> {
  if (!token) return null
  const rows = await db().select({ id: s.quote.id }).from(s.quote).where(eq(s.quote.number, number))
  return rows.find((r) => verifyToken("quote-view", r.id, token)) ?? null
}
