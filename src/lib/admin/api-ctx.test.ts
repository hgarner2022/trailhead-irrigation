// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { passesCancel, passesList } from "@/api/v1/passes/handlers"
import { apiDb, ORG, owner, tech } from "@/api/test-helpers"
import { ctxForJob, ctxFromSession } from "./api-ctx"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

const deps = (principal: typeof owner | null) => ({ database: () => db, getSession: async () => principal })

describe("ctxFromSession", () => {
  it("builds the context from the signed-in person and their organization", async () => {
    const ctx = await ctxFromSession(deps(owner))
    expect(ctx).toMatchObject({ organizationId: ORG, principal: { kind: "person", email: owner.email } })
    const out = await callApi(ctx, passesList, { limit: 2 })
    expect(out.data).toHaveLength(2)
  })
  it("refuses when nobody is signed in", async () => {
    await expect(ctxFromSession(deps(null))).rejects.toMatchObject({ code: "unauthorized" })
  })
  it("carries the person as they are: a tech reads their own and a pass that is not theirs is not found", async () => {
    await db.insert(s.person).values({ id: "person_tech_ctx", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech" })
    const ctx = await ctxFromSession(deps(tech))
    await expect(callApi(ctx, passesList, {})).resolves.toMatchObject({ data: [] })
    await expect(callApi(ctx, passesCancel, { id: "p5" })).rejects.toMatchObject({ code: "not_found" })
  })
  it("reads the role fresh: a session that says admin is a tech once the person is one, and an admin again when promoted back", async () => {
    const stale = { ...owner, id: "u-stale", email: tech.email, role: "admin" as const }
    expect((await ctxFromSession(deps(stale))).principal).toMatchObject({ role: "tech" })
    await expect(callApi(await ctxFromSession(deps(stale)), passesCancel, { id: "p5" })).rejects.toMatchObject({ code: "not_found" })
    await db.update(s.person).set({ role: "admin" }).where(eq(s.person.id, "person_tech_ctx"))
    expect((await ctxFromSession(deps(tech))).principal).toMatchObject({ role: "admin" })
    await db.update(s.person).set({ role: "tech" }).where(eq(s.person.id, "person_tech_ctx"))
  })
  it("refuses a person taken out of service, and one whose address is no longer a person's, whatever the session says", async () => {
    await db.update(s.person).set({ active: false }).where(eq(s.person.id, "person_tech_ctx"))
    await expect(ctxFromSession(deps(tech))).rejects.toMatchObject({ code: "unauthorized" })
    await expect(ctxFromSession(deps({ ...owner, email: tech.email }))).rejects.toMatchObject({ code: "unauthorized" })
    await db.update(s.person).set({ active: true }).where(eq(s.person.id, "person_tech_ctx"))
    await expect(ctxFromSession(deps({ ...owner, email: "gone@example.com" }))).rejects.toMatchObject({ code: "unauthorized" })
    await expect(ctxFromSession(deps(tech))).resolves.toBeDefined()
  })
  it("logs each call under the person", async () => {
    await callApi(await ctxFromSession(deps(owner)), passesList, {})
    const rows = await db.select().from(s.apiCall).where(eq(s.apiCall.principalId, owner.id))
    expect(rows.at(-1)).toMatchObject({ principalKind: "person", path: "/passes", status: 200 })
  })
})

describe("ctxForJob", () => {
  it("is a system principal with every scope, logged as system", async () => {
    vi.stubEnv("APP_URL", "https://site.test")
    const ctx = await ctxForJob(ORG, deps(null))
    expect(ctx.principal).toMatchObject({ kind: "api-key", id: "system", scopes: ["read", "write", "admin"] })
    await expect(callApi(ctx, passesCancel, { id: "p6" })).resolves.toMatchObject({ status: "cancelled" })
    const rows = await db.select().from(s.apiCall).where(eq(s.apiCall.principalId, "system"))
    expect(rows.at(-1)).toMatchObject({ path: "/passes/{id}/cancel", status: 200 })
  })
  it("is never rate limited", async () => {
    await db.insert(s.apiCall).values(Array.from({ length: 130 }, () => ({ organizationId: ORG, principalKind: "api-key" as const, principalId: "system", method: "GET", path: "/x", status: 200 })))
    await expect(callApi(await ctxForJob(ORG, deps(null)), passesList, {})).resolves.toBeDefined()
  })
})
