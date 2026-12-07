import "server-only"
import { db } from "@/db"
import { principalFromRequest } from "@/lib/auth/principal"
import { runCheck } from "@/lib/sentry/check"

export const dynamic = "force-dynamic"

/** POST only, no body, no data: raises one test error to Sentry for an owner or admin. See docs/ERROR_REPORTING.md. */
export async function POST(request: Request) {
  const principal = await principalFromRequest(db(), request)
  return runCheck(principal)
}
