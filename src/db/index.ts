import "server-only"
import { neon, neonConfig } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"
import { e2eEndpoint } from "@/lib/e2e-endpoints"
import * as schema from "./schema"
import { databaseUrlOf } from "./url"

let handle: ReturnType<typeof create> | undefined

function create() {
  // A preview on Vercel never reads the live database (`./url.ts`); the words are the ones a build with no database has always thrown.
  const url = databaseUrlOf(process.env)
  if (!url) throw new Error("DATABASE_URL is not set")
  // End-to-end runs only (src/lib/e2e-endpoints.ts): the Neon driver's HTTP address is a Postgres on this machine. Unset everywhere else.
  const local = e2eEndpoint("E2E_NEON_PROXY_URL")
  if (local) neonConfig.fetchEndpoint = () => `${local.origin}/sql`
  return drizzle(neon(url), { schema })
}

/** The Neon handle, created on first use so importing this module never needs DATABASE_URL. */
export function db() {
  handle ??= create()
  return handle
}

export { schema }
