import "server-only"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import type { AdminRole } from "./allow"
import { accountPrincipal } from "./account-principal"
import { currentPrincipal } from "./current"
import type { PersonPrincipal } from "./types"

/** Weakest to strongest. A manager and an admin are peers. */
const RANK: Record<AdminRole, number> = { tech: 0, admin: 1, manager: 1, owner: 2 }

/** Whether `role` is at least `min`. */
export const roleAtLeast = (role: AdminRole | undefined, min: AdminRole) => role !== undefined && RANK[role] >= RANK[min]

/**
 * The per-page guard for /admin: the signed-in admin, or a redirect to the
 * sign-in page. `minRole` defaults to the weakest admin role.
 */
export async function requireAdmin(minRole: AdminRole = "tech"): Promise<PersonPrincipal> {
  const session = (await auth())?.principal
  if (session?.type !== "admin") redirect("/admin/sign-in")
  // the person as they are today, not as their sign-in said: out of service is sent to sign in, a changed role applies at once
  const principal = await currentPrincipal((await import("@/db")).db(), session)
  if (!principal || !roleAtLeast(principal.role, minRole)) redirect("/admin/sign-in")
  return principal
}

/**
 * The per-page guard for /account: a customer or an admin, or a redirect to the sign-in page. An admin whose email is also a customer's
 * on file comes back as that customer (`accountPrincipal`), so the owner's own address sees the account as a customer; an admin with no
 * customer record stays an admin and the page says the account is for customers.
 */
export async function requireCustomer(): Promise<PersonPrincipal> {
  const principal = (await auth())?.principal
  if (!principal) redirect("/account/sign-in")
  if (principal.type === "customer") return principal
  const database = (await import("@/db")).db()
  // a person taken out of service keeps the account only if their email is also a customer's
  const fresh = await currentPrincipal(database, principal)
  const acting = await accountPrincipal(database, fresh ?? principal)
  if (!fresh && acting.type === "admin") redirect("/account/sign-in")
  return acting
}
