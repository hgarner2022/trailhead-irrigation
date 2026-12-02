import "server-only"
import { and, asc, eq, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { normalizeRole } from "@/lib/roles"
import type { Principal } from "./types"

// A session is a signed token made at sign-in, so what it says about a person (that they work here, and their role) can be days old.
// This is the one place the truth is read again: every request asks it (`callApi`, `requireAdmin`, `ctxFromSession`), so a person taken
// out of service is refused at once, everywhere, and an admin made a tech is a tech on their next call, not their next sign-in.
// Only staff are re-read: a customer acts on their own records by id, and a key is checked against its row on every request already.

/**
 * The principal as the database has it now. A person of the organization (`type` admin) is looked up by the email their sign-in proved:
 * null when no active person has it (taken out of service, or the address was moved to someone else), else the same principal with
 * the role they hold today (the same object when nothing changed). Anyone else comes back as they are.
 */
export async function currentPrincipal<P extends Principal>(db: Database, principal: P): Promise<P | null> {
  if (principal.kind !== "person" || principal.type !== "admin") return principal
  const [row] = await db
    .select({ role: s.person.role })
    .from(s.person)
    .where(and(eq(s.person.organizationId, principal.organizationId), eq(s.person.active, true), sql`lower(${s.person.email}) = ${principal.email.trim().toLowerCase()}`))
    .orderBy(asc(s.person.id))
    .limit(1)
  if (!row) return null
  const role = normalizeRole(row.role)
  return principal.role !== undefined && normalizeRole(principal.role) === role ? principal : { ...principal, role }
}
