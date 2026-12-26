// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import { visitKindEnum } from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { SERVICE_LIST } from "@/lib/services"
import { SMS_TEMPLATES, type SmsKind } from "@/sms/texts"
import { kindName } from "@/lib/pass/server/messages"
import { baseData } from "./data"
import { queueMessage, queueNote } from "./queue"
import { CODE_ALPHABET, isOwnPath, shortenLinks, shortLinkFor, shortLinkTarget } from "./short-link"
import { payUrl, quoteUrl, visitLinkExpiry, visitLinkUrl } from "./tokens"

const state = vi.hoisted(() => ({ db: null as unknown }))
vi.mock("@/db", () => ({ db: () => state.db }))
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`) }, notFound: () => { throw new Error("not-found") } }))

import ShortLinkPage from "@/app/(account)/l/[code]/page"

const origin = "https://site.test"
const SHORT = /https:\/\/site\.test\/l\/([a-z0-9]{8})(?![a-z0-9])/
/** the GSM-7 characters that count once: one outside them turns the whole text into parts of 70 */
const GSM7 = /^[A-Za-z0-9 @$_!"#%&'()*+,\-./:;<=>?]+$/
let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", origin)
  db = await apiDb()
  state.db = db
  await db.update(s.customer).set({ phone: "+17205550188", email: "andrea@example.com", contactBy: null }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

const codeOf = (path: string) => path.replace("/l/", "")
const open = (code: string) => ShortLinkPage({ params: Promise.resolve({ code }) })
const rowsFor = (target: string) => db.select().from(s.shortLink).where(eq(s.shortLink.target, target))

describe("a short link", () => {
  it("is eight unambiguous characters, and sends the browser to the path it stands for", async () => {
    expect(CODE_ALPHABET).not.toMatch(/[0o1l]/)
    const path = await shortLinkFor(db, ORG, "/pay/inv_a?token=abc", null)
    expect(path).toMatch(new RegExp(`^/l/[${CODE_ALPHABET}]{8}$`))
    await expect(open(codeOf(path))).rejects.toThrow("redirect:/pay/inv_a?token=abc")
  })
  it("is used again for the same path while it is live, and made anew once it has expired", async () => {
    const target = "/account/visits/v9?t=1.abc"
    const first = await shortLinkFor(db, ORG, target, new Date(Date.now() + 60_000))
    expect(await shortLinkFor(db, ORG, target, new Date(Date.now() + 60_000))).toBe(first)
    expect(await rowsFor(target)).toHaveLength(1)
    await db.update(s.shortLink).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(s.shortLink.id, codeOf(first)))
    expect(await shortLinkFor(db, ORG, target, new Date(Date.now() + 60_000))).not.toBe(first)
  })
  it("tries another code when one is taken", async () => {
    const taken = codeOf(await shortLinkFor(db, ORG, "/pay/inv_b?token=abc", null))
    const codes = [taken, "abcdefgh"]
    expect(await shortLinkFor(db, ORG, "/pay/inv_c?token=abc", null, () => codes.shift()!)).toBe("/l/abcdefgh")
    expect(await shortLinkTarget(db, taken)).toBe("/pay/inv_b?token=abc")
  })
  it("opens nothing when expired, unknown or malformed", async () => {
    const gone = codeOf(await shortLinkFor(db, ORG, "/pay/inv_d?token=abc", new Date(Date.now() - 1000)))
    for (const code of [gone, "zzzzzzzz", "nope", "../admin", ""]) await expect(open(code)).rejects.toThrow("not-found")
  })
  it("never leaves this site, when it is made or when a row says otherwise", async () => {
    for (const bad of ["https://evil.test/x", "//evil.test/x", "/\\evil.test", "/\t/evil.test", "javascript:alert(1)", "pay/x", ""]) {
      expect(isOwnPath(bad), bad).toBe(false)
      await expect(shortLinkFor(db, ORG, bad, null)).rejects.toThrow()
    }
    await db.insert(s.shortLink).values({ id: "badbadba", organizationId: ORG, target: "//evil.test/x" })
    await expect(open("badbadba")).rejects.toThrow("not-found")
  })
})

describe("the links in a text", () => {
  it("shortens a visit, pay and quote link with the token's own expiry, keeps the full stop after it, and leaves other addresses alone", async () => {
    const visit = visitLinkUrl(origin, "v1", "c1")
    const body = await shortenLinks(db, ORG, origin, `See ${visit}. Pay ${payUrl(origin, "i1")} Quote ${quoteUrl(origin, "q1", "Q-1")} Other https://evil.test/pay/i1?token=abc and ${origin}/account`)
    expect(body).toMatch(/^See https:\/\/site\.test\/l\/\w{8}\. Pay https:\/\/site\.test\/l\/\w{8} Quote https:\/\/site\.test\/l\/\w{8} Other https:\/\/evil\.test\/pay\/i1\?token=abc and https:\/\/site\.test\/account$/)
    const [row] = await rowsFor(visit.slice(origin.length))
    expect(row!.expiresAt).toEqual(visitLinkExpiry(new URL(visit).searchParams.get("t")!))
    expect((await rowsFor(payUrl("", "i1")))[0]!.expiresAt).toBeNull()
  })
  it("is the same link for a visit all day, so a text queued twice makes one row", () => {
    const at = (iso: string) => visitLinkUrl(origin, "v1", "c1", new Date(iso))
    expect(at("2027-05-20T01:00:00Z")).toBe(at("2027-05-20T23:00:00Z"))
    expect(at("2027-05-21T01:00:00Z")).not.toBe(at("2027-05-20T23:00:00Z"))
  })

  const base = { serviceName: "sprinkler repair", address: "1200 South Boulder Rd", firstName: "Andrea" }
  const longVisit = () => visitLinkUrl(origin, "v1", "c100")
  const dataOf = (kind: SmsKind): Record<string, unknown> => {
    const common = { ...baseData(origin, { firstName: "Andrea", email: "andrea@example.com" }), ...base }
    if (kind.startsWith("visit-cancelled")) return { ...common, day: "2027-05-05", paid: 0, visitUrl: longVisit() }
    if (kind.startsWith("invoice")) return { ...common, invoiceNumber: "INV-1", visitName: "sprinkler repair", lines: [], amount: 1450, tax: 0, total: 1450, dueOn: "2027-05-12", payUrl: payUrl(origin, "inv_9") }
    if (kind.startsWith("quote")) return { ...common, number: "Q-2027-0007", lines: [], total: 1200, quoteUrl: quoteUrl(origin, "quo_9", "Q-2027-0007") }
    return { ...common, visit: { id: "v1", name: "mid-season inspection", day: "2027-05-05", startTime: "10:30", who: "Ryan", address: "1200 South Boulder Rd", location: "", icsUrl: "", visitUrl: longVisit() } }
  }
  it.each(Object.keys(SMS_TEMPLATES) as SmsKind[])("%s goes with a short link, no token, and within two parts", async (kind) => {
    const data = dataOf(kind)
    expect(await queueMessage(db, { organizationId: ORG, customerId: "c100", kind, key: `short-${kind}`, data })).toBe(true)
    const [row] = await db.select().from(s.messageLog).where(eq(s.messageLog.key, `short-${kind}`))
    expect(row).toMatchObject({ channel: "sms", kind })
    // the approval confirmation is the one text with no link in its words
    if (kind === "quote-approved") expect(row!.body).not.toContain("http")
    else expect(row!.body).toMatch(SHORT)
    expect(row!.body).not.toMatch(/[?&](t|token)=/)
    // the same with the opt-out line a first text ends with, at the live site's longer address
    expect(row!.body.length + " Reply STOP to opt out.".length + ("https://www.trailheadirrigation.com".length - origin.length), row!.body).toBeLessThanOrEqual(320)
    // the row keeps the long link for the same message by email
    expect(row!.data).toEqual(data)
    if (kind !== "quote-approved") expect(await shortLinkTarget(db, row!.body.match(SHORT)![1]!)).toMatch(/^\/(account\/visits\/v1\?t|pay\/inv_9\?token|quote\/Q-2027-0007\?token)=/)
  })
  it("every kind stays within two parts, in GSM-7 letters, with an 11-letter name in the opening, the longest service it can carry, a long street and the opt-out line", async () => {
    // A visit's texts say the visit's own name (`kindName`), an invoice's and a quote's the line's, so those take the catalogue's longest. The live site's short link.
    const link = "https://www.trailheadirrigation.com/l/abcd2345"
    const byLength = (names: string[]) => names.sort((a, b) => b.length - a.length)[0]!
    const longest = byLength(SERVICE_LIST.map((x) => x.name.toLowerCase()))
    const visitName = byLength(visitKindEnum.enumValues.map(kindName))
    const common = { ...baseData("https://www.trailheadirrigation.com", { firstName: "Christopher", email: "c@example.com" }), serviceName: longest, address: "12480 Morgan Circle North" }
    const texts = Object.fromEntries(
      (Object.keys(SMS_TEMPLATES) as SmsKind[]).map((kind) => {
        const data = kind.startsWith("visit-cancelled") ? { ...common, day: "2027-09-29", paid: 1450, visitUrl: link, serviceName: visitName, person: "Christopher" }
          : kind.startsWith("invoice") ? { ...common, invoiceNumber: "INV-1", visitName: longest, lines: [], amount: 1450, tax: 0, total: 1450, dueOn: "2027-09-29", payUrl: link }
          : kind.startsWith("quote") ? { ...common, number: "Q-2027-0007", lines: [], total: 12_400, deposit: 3_100, depositPaid: true, quoteUrl: link }
          : { ...common, visit: { id: "v1", name: visitName, day: "2027-09-29", startTime: "10:30", who: "Christopher", address: common.address, location: "", icsUrl: "", visitUrl: link } }
        return [kind, (SMS_TEMPLATES[kind] as (d: unknown, o: unknown) => string)(data, { optOut: true })]
      }),
    )
    for (const [kind, t] of Object.entries(texts)) {
      // a text that runs to two parts holds 153 letters in each
      expect(t.length, `${kind}: ${t}`).toBeLessThanOrEqual(306)
      expect(t, kind).toMatch(GSM7)
    }
  })
  it("shortens a signed link in the office's own text", async () => {
    const note = await queueNote(db, { organizationId: ORG, customerId: "c100", text: `Here it is: ${longVisit()}`, key: "short-note" })
    const [row] = await db.select().from(s.messageLog).where(eq(s.messageLog.id, (note as { id: string }).id))
    expect(row!.body).toMatch(SHORT)
    expect(row!.body).not.toContain("?t=")
  })
})
