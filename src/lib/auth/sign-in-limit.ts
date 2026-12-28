import "server-only"
import { and, gt, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { signInAskAllowed } from "@/api/core/public-rate"

/**
 * The most sign-in links one email may have waiting at a time. A link lives ten minutes (`maxAge` in src/auth.ts) and its row is deleted when it is used, so this is three unused links
 * in ten minutes: a person who asked twice by mistake still gets one, and a script cannot fill an inbox or use up the email allowance receipts and invoices share.
 */
export const SIGN_IN_LINKS_PER_EMAIL = 3

/**
 * True when another sign-in link may be emailed to this address: fewer than `SIGN_IN_LINKS_PER_EMAIL` unexpired links are waiting for it (counted in the database, so every instance
 * agrees) and the client address asking is within its hour (`signInAskAllowed`, in memory). A refused ask sends nothing and makes no row, so the count can only fall, and the visitor
 * lands on the same "sent" page: the links already in the inbox still work. A count that cannot be read allows the link; the brake on the client address still holds.
 */
export async function signInLinkAllowed(db: Database, email: string, clientIp: string | undefined, now: Date): Promise<boolean> {
  if (!signInAskAllowed(clientIp, now)) return false
  try {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(s.authVerificationToken)
      .where(and(sql`lower(${s.authVerificationToken.identifier}) = ${email.trim().toLowerCase()}`, gt(s.authVerificationToken.expires, now)))
    return (row?.n ?? 0) < SIGN_IN_LINKS_PER_EMAIL
  } catch (error) {
    console.warn("signInLinkAllowed: the waiting links could not be counted", error instanceof Error ? error.message : error)
    return true
  }
}
