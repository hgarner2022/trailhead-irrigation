// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { DEFAULT_BOOKING_LIMITS } from "@/lib/settings/defaults"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, ORG, passJobOf } from "../../test-helpers"
import { PUBLIC_TOOLS } from "../../public/tools"
import { bookingsKnownAddress, bookingsKnownEmail } from "./handlers"

const { addressLookupsPerCallerPerHour: KNOWN_ADDRESS_PER_HOUR, emailChecksPerAddressPerHour: KNOWN_EMAIL_PER_ADDRESS_PER_HOUR } = DEFAULT_BOOKING_LIMITS

/**
 * A repeat customer is recognised by the address alone without telling a stranger who lives there (docs/plans/2026-11-26-known-customer-research.md). Every answer is read whole: an
 * address alone never yields a name, email, phone, card, gate code, access note or id; a wrong email yields nothing more than an unknown address; the right email yields the name and
 * whether a card is on file, never the card itself.
 */
const NOW = "2027-04-20T15:00:00Z"
const STREET = "9876 Testable Way"
const ZIP = "80516" // Erie
const SECRET = { firstName: "Andreasecret", lastName: "Daltonsecret", email: "andrea.secret@example.com", phone: "+13035550142", gate: "4242#", access: "Back gate, the dog is friendly", contact: "Sam Neighbour", contactPhone: "+13035550143", notes: "Valve box by the oak", pm: "pm_secret_123", brand: "visa", last4: "4242" }
let db: TestDb
let customerId = ""
let propertyId = ""
beforeAll(async () => {
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
  const job = await passJobOf(db, "p3")
  customerId = job.customerId
  propertyId = job.propertyId
  await db.update(s.property).set({ address: STREET, town: "Erie", zones: 8, controller: "Rachio 3", mustBeHome: true, gateCode: SECRET.gate, accessNote: SECRET.access, contactName: SECRET.contact, contactPhone: SECRET.contactPhone, notes: SECRET.notes }).where(eq(s.property.id, propertyId))
  await db.update(s.customer).set({ firstName: SECRET.firstName, lastName: SECRET.lastName, email: SECRET.email, phone: SECRET.phone, stripePaymentMethodId: SECRET.pm, cardBrand: SECRET.brand, cardLast4: SECRET.last4 }).where(eq(s.customer.id, customerId))
})
afterAll(() => {
  vi.unstubAllEnvs()
  return db.close()
})
beforeEach(() => resetPublicRate())

const anonymous = (): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] })
let ipCount = 0
/** a fresh client address per call unless one is given, so the caps are tested only where they are meant to be */
const visitor = (ip = `7.7.7.${++ipCount}`) => makeCtx(db, anonymous(), { now: new Date(NOW), clientIp: ip })

const FORBIDDEN_KEYS = ["id", "customerId", "propertyId", "email", "phone", "gateCode", "accessNote", "card", "cardBrand", "cardLast4", "brand", "last4", "contactName", "contactPhone", "notes", "stripePaymentMethodId", "address"]
const secretWords = (keepName: boolean) => Object.entries(SECRET).filter(([k]) => !(keepName && (k === "firstName" || k === "lastName"))).map(([, v]) => v).concat([customerId, propertyId])

/** Every key and every string of an answer, walked. */
function problemsIn(value: unknown, opts: { keepName?: boolean; forbidName?: boolean } = {}, path = "$"): string[] {
  const words = secretWords(Boolean(opts.keepName))
  const keys = opts.forbidName ? [...FORBIDDEN_KEYS, "firstName", "lastName", "hasCard"] : FORBIDDEN_KEYS
  if (typeof value === "string") return words.some((w) => w && value.toLowerCase().includes(w.toLowerCase())) ? [`${path}: "${value}"`] : []
  if (Array.isArray(value)) return value.flatMap((v, i) => problemsIn(v, opts, `${path}[${i}]`))
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => [...(keys.includes(k) ? [`${path}.${k}`] : []), ...problemsIn(v, opts, `${path}.${k}`)])
  return []
}

const at = (address = STREET, zip = ZIP) => ({ property: { address, zip } })

describe("bookings.knownAddress: the address alone", () => {
  it("an address on file answers On file and the yard's zone count, controller and must-be-home, and nothing personal", async () => {
    for (const address of [STREET, "9876 testable way.", "9876 Testable  WAY"]) {
      const out = await callApi(visitor(), bookingsKnownAddress, at(address))
      expect(out).toEqual({ onFile: true, zones: 8, controller: "Rachio 3", mustBeHome: true })
      expect(problemsIn(out, { forbidName: true })).toEqual([])
      expect(Object.keys(out).sort()).toEqual(["controller", "mustBeHome", "onFile", "zones"])
    }
  })

  it("an address not on file, another town's ZIP and an unserved ZIP answer `{ onFile: false }` alone", async () => {
    for (const q of [at("1 Nowhere Rd"), at(STREET, "80501"), at(STREET, "90210")]) expect(await callApi(visitor(), bookingsKnownAddress, q)).toEqual({ onFile: false })
  })

  it("refuses while the booking form is off", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "off")
    try {
      await expect(callApi(visitor(), bookingsKnownAddress, at())).rejects.toMatchObject({ code: "not_found" })
      await expect(callApi(visitor(), bookingsKnownEmail, { ...at(), email: SECRET.email })).rejects.toMatchObject({ code: "not_found" })
    } finally {
      vi.stubEnv("APP_BOOKING_FORM", "on")
    }
  })

  it(`caps one client address at ${KNOWN_ADDRESS_PER_HOUR} lookups an hour, with the anonymous brake's sentence`, async () => {
    const ip = "8.8.8.1"
    // a minute apart, so the per-minute brake is not what refuses
    const ctxAt = (i: number) => makeCtx(db, anonymous(), { now: new Date(Date.parse(NOW) + i * 61_000), clientIp: ip })
    for (let i = 0; i < KNOWN_ADDRESS_PER_HOUR; i++) await callApi(ctxAt(i), bookingsKnownAddress, at(`${i + 1} Walk St`))
    await expect(callApi(ctxAt(KNOWN_ADDRESS_PER_HOUR), bookingsKnownAddress, at())).rejects.toMatchObject({ code: "rate_limited", message: "Too many requests. Wait a minute and try again." })
    // another client address is not held by it
    expect((await callApi(visitor(), bookingsKnownAddress, at())).onFile).toBe(true)
  })
})

describe("bookings.knownEmail: the address and the typed email", () => {
  it("the email on file (any case, spaces around it) answers the name and whether a card is on file, never the card, phone or anything else", async () => {
    for (const email of [SECRET.email, `  ${SECRET.email.toUpperCase()} `]) {
      const out = await callApi(visitor(), bookingsKnownEmail, { ...at(), email })
      expect(out).toEqual({ match: true, firstName: SECRET.firstName, lastName: SECRET.lastName, hasCard: true })
      expect(problemsIn(out, { keepName: true })).toEqual([])
    }
  })

  it("a wrong email, and an unknown address with the right email, answer `{ match: false }` and nothing else: the same as an address not on file", async () => {
    const unknown = await callApi(visitor(), bookingsKnownEmail, { ...at("1 Nowhere Rd"), email: "someone@example.com" })
    expect(unknown).toEqual({ match: false })
    for (const q of [{ ...at(), email: "someone@example.com" }, { ...at(), email: "andrea.secret@example.co" }, { ...at("1 Nowhere Rd"), email: SECRET.email }, { ...at(STREET, "80501"), email: SECRET.email }]) {
      const out = await callApi(visitor(), bookingsKnownEmail, q)
      expect(out).toEqual(unknown)
      expect(problemsIn(out, { forbidName: true })).toEqual([])
    }
  })

  it("a customer with no card answers hasCard false", async () => {
    await db.update(s.customer).set({ stripePaymentMethodId: null }).where(eq(s.customer.id, customerId))
    try {
      expect(await callApi(visitor(), bookingsKnownEmail, { ...at(), email: SECRET.email })).toMatchObject({ match: true, hasCard: false })
    } finally {
      await db.update(s.customer).set({ stripePaymentMethodId: SECRET.pm }).where(eq(s.customer.id, customerId))
    }
  })

  it(`caps the email checks against one address at ${KNOWN_EMAIL_PER_ADDRESS_PER_HOUR} an hour, whichever client address sends them`, async () => {
    const ctxAt = (i: number) => makeCtx(db, anonymous(), { now: new Date(Date.parse(NOW) + i * 61_000), clientIp: `9.9.9.${i}` })
    for (let i = 0; i < KNOWN_EMAIL_PER_ADDRESS_PER_HOUR; i++) await callApi(ctxAt(i), bookingsKnownEmail, { ...at(), email: `guess${i}@example.com` })
    await expect(callApi(ctxAt(KNOWN_EMAIL_PER_ADDRESS_PER_HOUR), bookingsKnownEmail, { ...at(), email: SECRET.email })).rejects.toMatchObject({ code: "rate_limited", message: "Too many requests. Wait a minute and try again." })
  })

  it("neither is a public tool", () => {
    const names = PUBLIC_TOOLS.map((t) => t.name)
    expect(names).not.toContain("bookings.knownAddress")
    expect(names).not.toContain("bookings.knownEmail")
  })
})
