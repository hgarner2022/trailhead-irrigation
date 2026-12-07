import "server-only"
import { neon, neonConfig } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"
import { e2eEndpoint } from "@/lib/e2e-endpoints"
import { readEnv } from "@/lib/env"
import * as schema from "./schema"

let handle: ReturnType<typeof create> | undefined

function create() {
  const { DATABASE_URL } = readEnv(["DATABASE_URL"])
  // End-to-end runs only (src/lib/e2e-endpoints.ts): the Neon driver's HTTP address is a Postgres on this machine. Unset everywhere else.
  const local = e2eEndpoint("E2E_NEON_PROXY_URL")
  if (local) neonConfig.fetchEndpoint = () => `${local.origin}/sql`
  return drizzle(neon(DATABASE_URL), { schema })
}

/** The Neon handle, created on first use so importing this module never needs DATABASE_URL. */
export function db() {
  handle ??= create()
  return handle
}

export { schema }
