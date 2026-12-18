// The throwaway half of the end-to-end suite, started by Playwright's `webServer` (playwright.config.ts) next to the app:
//   one PGlite database, migrated and seeded (e2e/harness/seed.ts), served to the app as a Neon HTTP endpoint (neon-proxy.ts),
//   and a pretend Stripe API on the same port (fake-stripe.ts). Also `/__e2e/*` for the specs: health, SQL, and the Stripe calls seen.
// Nothing here can reach a real database or a real provider: it listens on 127.0.0.1 and never opens another connection.
import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import * as schema from "@/db/schema"
import { migrationsFolder } from "@/db/test-db"
import { calls, fakeStripe, paySession, saveSetupCard } from "./fake-stripe"
import { startNeonProxy } from "./neon-proxy"
import { seedE2e } from "./seed"

const port = Number(process.env.E2E_STACK_PORT ?? 4011)

async function main() {
  const client = new PGlite()
  const db = drizzle(client, { schema })
  await migrate(db, { migrationsFolder })
  await seedE2e(db)

  const proxy = await startNeonProxy(client, {
    port,
    async extra(req, res, pg, exclusive) {
      const path = new URL(req.url ?? "/", "http://127.0.0.1").pathname
      if (await fakeStripe(req, res)) return true
      if (path === "/__e2e/health") return res.writeHead(200).end("ok"), true
      if (path === "/__e2e/stripe-calls") return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(calls)), true
      // the pretend customer pays on Stripe's page: the session then reads paid when the app asks Stripe for it
      if (path === "/__e2e/stripe-pay" && req.method === "POST") {
        const query = new URL(req.url ?? "/", "http://127.0.0.1").searchParams
        return res.writeHead(paySession(query.get("session") ?? "", query.get("intent") ?? "pi_e2e") ? 200 : 404).end(), true
      }
      // the pretend customer finishes Stripe's embedded card form (setup mode): that session saves a card from now on
      if (path === "/__e2e/stripe-save-card" && req.method === "POST") {
        const q = new URL(req.url ?? "/", "http://127.0.0.1").searchParams
        const saved = saveSetupCard(q.get("session") ?? undefined, { ...(q.get("brand") ? { brand: q.get("brand")! } : {}), ...(q.get("last4") ? { last4: q.get("last4")! } : {}) })
        return res.writeHead(saved ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify({ session: saved })), true
      }
      if (path === "/__e2e/query" && req.method === "POST") {
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const { sql, params } = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { sql: string; params?: unknown[] }
        try {
          const result = await exclusive(() => pg.query(sql, params ?? []))
          res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(result.rows))
        } catch (error) {
          res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ message: String(error) }))
        }
        return true
      }
      return false
    },
  })
  console.log(`e2e stack ready on ${proxy.origin}`)
  const stop = async () => {
    await proxy.close()
    await client.close()
    process.exit(0)
  }
  process.on("SIGTERM", stop)
  process.on("SIGINT", stop)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
