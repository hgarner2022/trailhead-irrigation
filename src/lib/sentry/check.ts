import type { Principal } from "@/lib/auth/types"
import { flush, reportError } from "./report"

export const CHECK_MESSAGE = "Sentry check: this error was thrown on purpose by an owner or admin"

/** Who may trigger the check: a signed-in owner or admin, nobody else (not a manager, a tech, a customer, a key or the public). */
export function mayRunCheck(principal: Principal | null): boolean {
  return principal?.kind === "person" && principal.type === "admin" && (principal.role === "owner" || principal.role === "admin")
}

/** Throws a known error, reports it the way any other server error is reported, and answers 500 so the deploy can be verified end to end. */
export async function runCheck(principal: Principal | null): Promise<Response> {
  if (!mayRunCheck(principal)) return Response.json({ error: "forbidden" }, { status: 403 })
  const error = new Error(CHECK_MESSAGE)
  reportError(error, "sentry-check")
  await flush()
  return Response.json({ sent: true, note: "An error event named in docs/ERROR_REPORTING.md should appear in Sentry within a minute." }, { status: 500 })
}
