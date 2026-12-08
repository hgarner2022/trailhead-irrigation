// @vitest-environment node
import { neon, neonConfig } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"
import { PGlite } from "@electric-sql/pglite"
import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { atomically } from "@/db/atomic"
import * as s from "@/db/schema"
import { migrate } from "drizzle-orm/pglite/migrator"
import { drizzle as drizzlePglite } from "drizzle-orm/pglite"
import { migrationsFolder } from "@/db/test-db"
import { startNeonProxy, type NeonProxy } from "./neon-proxy"

// The real production driver (neon-http) against the e2e endpoint: proves it speaks Neon's wire shape, with the real schema and `atomically`.
let client: PGlite
let proxy: NeonProxy
let db: ReturnType<typeof drizzle<typeof s>>

beforeAll(async () => {
  client = new PGlite()
  await migrate(drizzlePglite(client, { schema: s }), { migrationsFolder })
  proxy = await startNeonProxy(client)
  neonConfig.fetchEndpoint = () => `${proxy.origin}/sql`
  db = drizzle(neon("postgres://user:pw@localhost/trailhead"), { schema: s })
  await db.insert(s.organization).values({ id: "org_e2e", name: "Test org", settings: {} as never, termsVersion: "2026-11" })
})

afterAll(async () => {
  await proxy.close()
  await client.close()
})

describe("neon proxy over PGlite", () => {
  it("reads and writes rows with their real types", async () => {
    const [org] = await db.select().from(s.organization).where(eq(s.organization.id, "org_e2e"))
    expect(org?.name).toBe("Test org")
    expect(org?.createdAt).toBeInstanceOf(Date)
    expect(org?.settings).toEqual({})
  })

  it("runs a batch as one transaction: all of it or none", async () => {
    await atomically(db as never, (d) => [d.insert(s.settingsChange).values({ organizationId: "org_e2e", byEmail: "a@example.com", field: "a", fromValue: "1", toValue: "2" })])
    const before = await db.select().from(s.settingsChange)
    await expect(
      atomically(db as never, (d) => [
        d.insert(s.settingsChange).values({ organizationId: "org_e2e", byEmail: "b@example.com", field: "b", fromValue: "1", toValue: "2" }),
        d.insert(s.settingsChange).values({ organizationId: "missing_org", byEmail: "c@example.com", field: "c", fromValue: "1", toValue: "2" }),
      ]),
    ).rejects.toMatchObject({ code: "23503" })
    expect(await db.select().from(s.settingsChange)).toHaveLength(before.length)
  })

  it("answers a Postgres error as the driver's error with its code", async () => {
    await expect(db.insert(s.organization).values({ id: "org_e2e", name: "Again", settings: {} as never, termsVersion: "x" })).rejects.toMatchObject({ cause: { code: "23505" } })
  })
})
