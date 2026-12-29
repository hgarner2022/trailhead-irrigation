import "server-only"
import { and, eq, ne, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { TIME_ZONE } from "../types"
import { stopAtFor, type ProviderProduct } from "./provider-limits"

export const PROVIDER_LIMIT_KIND = "provider-limit"

/** The Mountain month of an instant, "YYYY-MM". */
export function monthKey(now: Date): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit" }).formatToParts(now).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}`
}

const monthName = (now: Date) => new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, month: "long" }).format(now)

/** The design's words (3.6), for the allowance row and for a provider that is not answering. */
export const LIMIT_ROW = (month: string) => `Mapbox drive times paused for ${month}: the free allowance is nearly used. Estimated times are in use.`
export const DOWN_ROW = "Mapbox is not answering. Estimated drive times are in use."

/**
 * Reserves `n` units of `product` for this month BEFORE a call, in one atomic statement: the row is made on first use and `used` is raised only where
 * `used + n <= stop_at`, so two parallel requests can never both pass the limit. True when the units are reserved (and stay counted whatever the call
 * does); false when they are refused, in which case the first refusal of the month raises one Home row. Never throws: a counter that cannot be
 * read refuses, so a broken counter can only mean the estimate, never a bill. `homeRow: false` marks the month paused and raises no Home row (the row's words are Mapbox's).
 */
export async function reserve(db: Database, organizationId: string, product: ProviderProduct, n: number, now: Date, opts: { homeRow?: boolean } = {}): Promise<boolean> {
  const month = monthKey(now)
  const stop = stopAtFor(product)
  try {
    if (n <= stop) {
      const got = await db
        .insert(s.providerUsage)
        .values({ organizationId, product, month, used: n, stopAt: stop })
        .onConflictDoUpdate({
          target: [s.providerUsage.organizationId, s.providerUsage.product, s.providerUsage.month],
          set: { used: sql`${s.providerUsage.used} + ${n}`, updatedAt: now },
          setWhere: sql`${s.providerUsage.used} + ${n} <= ${s.providerUsage.stopAt}`,
        })
        .returning({ used: s.providerUsage.used })
      if (got[0]) return true
    }
    await pause(db, organizationId, product, month, now, opts.homeRow ?? true)
    return false
  } catch {
    return false
  }
}

/** Marks the month paused (the first refusal only) and raises the one Home row for it. */
async function pause(db: Database, organizationId: string, product: ProviderProduct, month: string, now: Date, homeRow: boolean): Promise<void> {
  const first = await db
    .update(s.providerUsage)
    .set({ pausedAt: now, updatedAt: now })
    .where(and(eq(s.providerUsage.organizationId, organizationId), eq(s.providerUsage.product, product), eq(s.providerUsage.month, month), sql`${s.providerUsage.pausedAt} is null`))
    .returning({ id: s.providerUsage.id })
  if (first[0] && homeRow) await raiseRow(db, organizationId, `${product}-${month}`, LIMIT_ROW(monthName(now)), now)
}

/**
 * One dismissable Home row, unique on kind and key (a repeat adds nothing, and a dismissed row stays dismissed). A row for an earlier month is taken off Home
 * when a new month's is raised, so it clears itself when the month turns. The month is the last seven characters of the key.
 */
export async function raiseRow(db: Database, organizationId: string, key: string, message: string, now: Date): Promise<void> {
  await db.insert(s.adminAlert).values({ organizationId, kind: PROVIDER_LIMIT_KIND, key, message, createdAt: now, updatedAt: now }).onConflictDoNothing()
  await db
    .update(s.adminAlert)
    .set({ resolvedAt: now, updatedAt: now })
    .where(and(eq(s.adminAlert.organizationId, organizationId), eq(s.adminAlert.kind, PROVIDER_LIMIT_KIND), ne(s.adminAlert.key, key), sql`right(${s.adminAlert.key}, 7) <> ${key.slice(-7)}`, sql`${s.adminAlert.resolvedAt} is null`))
}

/** Raises the row for a provider that keeps refusing our token (401 or 403): once per Mountain month. */
export async function raiseDownRow(db: Database, organizationId: string, product: ProviderProduct, now: Date): Promise<void> {
  await raiseRow(db, organizationId, `${product}-down-${monthKey(now)}`, DOWN_ROW, now)
}
