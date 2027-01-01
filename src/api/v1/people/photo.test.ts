// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import type { TestDb } from "@/db/test-db"
import * as s from "@/db/schema"

const blob = vi.hoisted(() => ({ files: new Map<string, { size: number; contentType: string }>(), removed: [] as string[] }))
vi.mock("@vercel/blob", () => ({
  head: async (key: string) => {
    const f = blob.files.get(key)
    if (!f) throw new Error("not found")
    return { size: f.size, contentType: f.contentType }
  },
  del: async (key: string) => { blob.removed.push(key); blob.files.delete(key) },
  get: async () => null,
}))

import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, customerPerson, ORG, owner, readKey, tech } from "../../test-helpers"
import { peopleList, peopleMe } from "./handlers"
import { peopleRemovePhoto, peopleSetPhoto, personForPhoto, personPhotoFor } from "./photo"

let db: TestDb
let ryan: string
let techId: string
beforeAll(async () => {
  db = await apiDb()
  const people = (await callApi(ctxFor(db, readKey), peopleList, {})).data
  ryan = people.find((p) => p.name === "Ryan Garner")!.id
  // the tech who signs in has a person row with their email
  const [row] = await db.insert(s.person).values({ organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech" }).returning()
  techId = row!.id
})
afterAll(() => db.close())

const put = (key: string, file = { size: 2000, contentType: "image/jpeg" }) => (blob.files.set(key, file), key)
const changes = async () => (await db.select().from(s.settingsChange).where(eq(s.settingsChange.organizationId, ORG))).filter((c) => c.field.endsWith(" photo")).map((c) => [c.field, c.fromValue, c.toValue])

describe("a staff member's picture", () => {
  it("an admin sets anyone's: the key is kept, the address carries its own version, and the log says it is on file", async () => {
    const key = put(`person-photos/${ryan}/me-abc123.jpg`)
    const out = await callApi(ctxFor(db, owner), peopleSetPhoto, { id: ryan, blobKey: key })
    expect(out.photo).toMatch(new RegExp(`^/api/people/${ryan}/photo\\?v=`))
    expect((await callApi(ctxFor(db, readKey), peopleList, {})).data.find((p) => p.id === ryan)!.photo).toBe(out.photo)
    expect(await changes()).toEqual([["Ryan Garner photo", "None", "On file"]])
  })
  it("a new picture replaces the old one and removes the old file; the same key again changes nothing", async () => {
    const first = `person-photos/${ryan}/me-abc123.jpg`
    const key = put(`person-photos/${ryan}/new-def456.png`, { size: 9000, contentType: "image/png" })
    const out = await callApi(ctxFor(db, adminKey), peopleSetPhoto, { id: ryan, blobKey: key })
    expect(blob.removed).toContain(first)
    expect(out.photo).toContain("def456png")
    await callApi(ctxFor(db, adminKey), peopleSetPhoto, { id: ryan, blobKey: key })
    expect((await changes()).slice(1)).toEqual([["Ryan Garner photo", "On file", "Replaced"]])
  })
  it("refuses a key outside the person's folder, a file the store does not hold, one over 10 MB and one that is not a photo (and removes it)", async () => {
    await expect(callApi(ctxFor(db, owner), peopleSetPhoto, { id: ryan, blobKey: put(`person-photos/${techId}/x.jpg`) })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, owner), peopleSetPhoto, { id: ryan, blobKey: put(`photos/visit_1/x.jpg`) })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, owner), peopleSetPhoto, { id: ryan, blobKey: `person-photos/${ryan}/never-arrived.jpg` })).rejects.toMatchObject({ message: "Upload failed. Try again." })
    const big = put(`person-photos/${ryan}/big.jpg`, { size: 11 * 1024 * 1024, contentType: "image/jpeg" })
    await expect(callApi(ctxFor(db, owner), peopleSetPhoto, { id: ryan, blobKey: big })).rejects.toMatchObject({ message: "That photo is over 10 MB." })
    const pdf = put(`person-photos/${ryan}/cv.pdf`, { size: 100, contentType: "application/pdf" })
    await expect(callApi(ctxFor(db, owner), peopleSetPhoto, { id: ryan, blobKey: pdf })).rejects.toMatchObject({ code: "invalid" })
    expect(blob.removed).toEqual(expect.arrayContaining([big, pdf]))
    expect((await callApi(ctxFor(db, readKey), peopleList, {})).data.find((p) => p.id === ryan)!.photo).toContain("def456png")
  })
  it("a tech sets and removes their own, and never a colleague's (not found, as a missing person is)", async () => {
    const mine = put(`person-photos/${techId}/me.webp`, { size: 500, contentType: "image/webp" })
    expect((await callApi(ctxFor(db, tech), peopleSetPhoto, { id: techId, blobKey: mine })).photo).toBeTruthy()
    expect((await callApi(ctxFor(db, tech), peopleMe, {})).photo).toBeTruthy()
    await expect(callApi(ctxFor(db, tech), peopleSetPhoto, { id: ryan, blobKey: put(`person-photos/${ryan}/prank.jpg`) })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(ctxFor(db, tech), peopleRemovePhoto, { id: ryan })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(ctxFor(db, tech), peopleSetPhoto, { id: "missing", blobKey: "person-photos/missing/x.jpg" })).rejects.toMatchObject({ code: "not_found" })
    expect((await callApi(ctxFor(db, tech), peopleRemovePhoto, { id: techId })).photo).toBeNull()
    expect(blob.removed).toContain(mine)
  })
  it("a read key sets nothing, and a customer is nobody here", async () => {
    await expect(callApi(ctxFor(db, readKey), peopleSetPhoto, { id: ryan, blobKey: `person-photos/${ryan}/x.jpg` })).rejects.toMatchObject({ code: "forbidden" })
    await expect(personForPhoto(ctxFor(db, customerPerson("cust_any")), ryan)).rejects.toMatchObject({ code: "forbidden" })
    expect(await personPhotoFor(ctxFor(db, customerPerson("cust_any")), ryan)).toBeNull()
  })
  it("the team reads a picture; a person with none, and a missing person, read as nothing", async () => {
    expect((await personPhotoFor(ctxFor(db, tech), ryan))?.photoKey).toBe(`person-photos/${ryan}/new-def456.png`)
    expect(await personPhotoFor(ctxFor(db, owner), techId)).toBeNull()
    expect(await personPhotoFor(ctxFor(db, owner), "missing")).toBeNull()
  })
  it("Remove takes it away, removes the file and logs it; again changes nothing", async () => {
    expect((await callApi(ctxFor(db, owner), peopleRemovePhoto, { id: ryan })).photo).toBeNull()
    expect(blob.removed).toContain(`person-photos/${ryan}/new-def456.png`)
    await callApi(ctxFor(db, owner), peopleRemovePhoto, { id: ryan })
    expect((await changes()).filter((c) => c[0] === "Ryan Garner photo").at(-1)).toEqual(["Ryan Garner photo", "On file", "Removed"])
    expect((await changes()).filter((c) => c[2] === "Removed" && c[0] === "Ryan Garner photo")).toHaveLength(1)
  })
})
