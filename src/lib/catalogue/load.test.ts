// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq, and } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { SERVICE_LIST } from "@/lib/services"
import { loadCatalogue } from "./load"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

describe("loadCatalogue", () => {
  it("reads the organization's rows, the seeded defaults at first", async () => {
    const rows = await loadCatalogue(ORG, { database: () => db as never })
    expect(rows.map((r) => r.key).sort()).toEqual(SERVICE_LIST.map((r) => r.key).sort())
    expect(rows.find((r) => r.key === "blowout")).toMatchObject({ price: 95, includedZones: 6, extraZonePrice: 10 })
  })
  it("reads Trailhead's organization when none is given, and follows a price saved in Settings", async () => {
    await db.update(s.service).set({ price: 99 }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "blowout")))
    expect((await loadCatalogue(undefined, { database: () => db as never })).find((r) => r.key === "blowout")?.price).toBe(99)
    await db.update(s.service).set({ price: 95 }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "blowout")))
  })
  it("leaves out a deactivated service", async () => {
    await db.update(s.service).set({ active: false }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "aeration")))
    expect((await loadCatalogue(ORG, { database: () => db as never })).some((r) => r.key === "aeration")).toBe(false)
    await db.update(s.service).set({ active: true }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "aeration")))
  })
  it("answers the defaults when the database cannot be read", async () => {
    const broken = () => { throw new Error("no DATABASE_URL") }
    expect(await loadCatalogue(ORG, { database: broken })).toEqual([...SERVICE_LIST])
  })
})
