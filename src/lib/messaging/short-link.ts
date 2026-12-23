import "server-only"
import { randomInt } from "node:crypto"
import { and, desc, eq, gt, isNull, or } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { visitLinkExpiry } from "./tokens"

// Short links for texts: `https://<site>/l/<code>` in place of a long signed address. An email keeps the long one (its buttons hide it).

/** Lowercase letters and digits with the look-alikes (0, o, 1, l) left out. */
export const CODE_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"
export const CODE_LENGTH = 8
const CODE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`)

const newCode = () => Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("")

const HERE = "https://here.invalid"

/** Whether `target` is a path on this site and nothing else: a whole address, `//host`, `/\\host` and the like all resolve to another origin and are refused. */
export function isOwnPath(target: string): boolean {
  if (!target.startsWith("/")) return false
  try {
    return new URL(target, HERE).origin === HERE
  } catch {
    return false
  }
}

/**
 * The short path (`/l/<code>`) that opens `path`, a path with its query on this site. A live code for the same path is used again, so a text queued twice makes one row. `expiresAt` is
 * when the token inside the path ends; null for one that does not. `makeCode` is for tests.
 */
export async function shortLinkFor(db: Database, organizationId: string, path: string, expiresAt: Date | null, makeCode: () => string = newCode): Promise<string> {
  if (!isOwnPath(path)) throw new Error("A short link opens a page on this site only")
  const [live] = await db
    .select({ id: s.shortLink.id })
    .from(s.shortLink)
    .where(and(eq(s.shortLink.organizationId, organizationId), eq(s.shortLink.target, path), or(isNull(s.shortLink.expiresAt), gt(s.shortLink.expiresAt, new Date()))))
    .orderBy(desc(s.shortLink.createdAt))
    .limit(1)
  if (live) return `/l/${live.id}`
  for (let attempt = 0; attempt < 5; attempt++) {
    const [made] = await db.insert(s.shortLink).values({ id: makeCode(), organizationId, target: path, expiresAt }).onConflictDoNothing().returning({ id: s.shortLink.id })
    if (made) return `/l/${made.id}`
  }
  throw new Error("No free short link code")
}

/** The path a code opens, or null when the code is unknown, malformed or expired. */
export async function shortLinkTarget(db: Database, code: string, now = new Date()): Promise<string | null> {
  if (!CODE.test(code)) return null
  const [row] = await db.select().from(s.shortLink).where(eq(s.shortLink.id, code))
  if (!row || (row.expiresAt && row.expiresAt <= now) || !isOwnPath(row.target)) return null
  return row.target
}

// The signed pages a text links to: one visit (`visitLinkUrl`), an invoice's pay page (`payUrl`) and a quote (`quoteUrl`).
const SIGNED = /\/(?:account\/visits\/[\w.%-]+\?t|(?:pay|quote)\/[\w.%-]+\?token)=[\w.-]+/.source

/** A text's words with every signed address on `origin` replaced by its short link; everything else, an address elsewhere included, stays as written. */
export async function shortenLinks(db: Database, organizationId: string, origin: string, body: string): Promise<string> {
  const base = origin.replace(/\/+$/, "")
  const found = body.match(new RegExp(`${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${SIGNED}`, "g")) ?? []
  let out = body
  // a full stop typed after the link is the sentence's, not the token's
  for (const url of new Set(found.map((u) => u.replace(/\.+$/, "")))) {
    const path = url.slice(base.length)
    const t = new URL(url).searchParams.get("t")
    out = out.replaceAll(url, `${base}${await shortLinkFor(db, organizationId, path, t ? visitLinkExpiry(t) : null)}`)
  }
  return out
}
