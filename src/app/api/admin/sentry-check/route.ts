import "server-only"
import { db } from "@/db"
import { principalFromRequest } from "@/lib/auth/principal"
import { runCheck } from "@/lib/sentry/check"

export const dynamic = "force-dynamic"

/**
 * No body, no data: raises one test error to Sentry for an owner or admin. See docs/ERROR_REPORTING.md.
 * GET does the same so a signed-in owner can run the check by opening the address in a browser; it changes nothing.
 */
export async function POST(request: Request) {
  const principal = await principalFromRequest(db(), request)
  return runCheck(principal)
}

export async function GET(request: Request) {
  const principal = await principalFromRequest(db(), request)
  return runCheck(principal)
}
