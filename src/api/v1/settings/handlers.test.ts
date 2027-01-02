// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { ORG, adminKey, apiDb, ctxFor, owner, readKey, writeKey } from "../../test-helpers"
import { settingsChangesList, settingsGet, settingsUpdate } from "./handlers"
import { loadCutoffDays } from "@/lib/settings/server/cutoff-days"
import { loadCompany } from "@/lib/settings/server/company"
import { loadReviewCount, loadServiceArea } from "@/lib/settings/server/service-area"
import { serviceability } from "@/lib/places"
import { cutoffRefusal } from "@/lib/portal/words"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

describe("settings", () => {
  it("reads the settings with the terms version and no trucks or areas", async () => {
    const out = await callApi(ctxFor(db, readKey), settingsGet, {})
    expect(out.termsVersion).toBe("2026-11")
    expect(out.windows.map((w) => w.kind)).toEqual(["turn-on", "inspection", "blowout"])
    expect(out.windows.find((w) => w.kind === "blowout")!.leadWeeks).toBe(2)
    expect(out).not.toHaveProperty("trucks")
  })
  it("says the settings are not confirmed until one is saved, then logs one row per changed leaf", async () => {
    const fresh = await apiDb()
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).confirmed).toBe(false)
    const windows = (await callApi(ctxFor(fresh, readKey), settingsGet, {})).windows.map((w) => (w.kind === "turn-on" ? { ...w, opensOn: "2027-05-03", leadWeeks: 3 } : w))
    const out = await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "windows", value: windows })
    expect(out.confirmed).toBe(true)
    const log = (await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data
    expect(log.map((c) => c.field).sort()).toEqual(["windows.turn-on.leadWeeks", "windows.turn-on.opensOn"])
    expect(log.find((c) => c.field === "windows.turn-on.leadWeeks")).toMatchObject({ to: "3 weeks ahead" })
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).confirmed).toBe(true)
    await fresh.close()
  })
  it("updates one section and writes who changed it, from and to", async () => {
    const out = await callApi(ctxFor(db, owner), settingsUpdate, { section: "bufferPercentEarly", value: 25 })
    expect(out.bufferPercentEarly).toBe(25)
    expect((await callApi(ctxFor(db, readKey), settingsGet, {})).bufferPercentEarly).toBe(25)
    const log = await callApi(ctxFor(db, readKey), settingsChangesList, {})
    expect(log.data[0]).toMatchObject({ who: "owner@example.com", field: "bufferPercentEarly", to: "25 percent" })
    expect(log.data[0]!.from).toMatch(/ percent$/)
  })
  it("logs a key's change under the key, and nothing for a no-op", async () => {
    await callApi(ctxFor(db, adminKey), settingsUpdate, { section: "springTownOrder", value: ["Longmont", "Erie"] })
    await callApi(ctxFor(db, adminKey), settingsUpdate, { section: "springTownOrder", value: ["Longmont", "Erie"] })
    const log = await callApi(ctxFor(db, readKey), settingsChangesList, {})
    expect(log.data.filter((c) => c.field === "springTownOrder")).toHaveLength(1)
    expect(log.data[0]).toMatchObject({ who: "api-key:k-read-write-admin", to: "Longmont, Erie" })
  })
  it("validates the value against the section", async () => {
    const error = await callApi(ctxFor(db, adminKey), settingsUpdate, { section: "bufferPercentLate", value: 140 }).catch((e: unknown) => e)
    expect(error).toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, adminKey), settingsUpdate, { section: "springTownOrder", value: ["Denver"] })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, adminKey), settingsUpdate, { section: "trucks", value: [] })).rejects.toMatchObject({ code: "invalid" })
  })
  it("reads the billing defaults (due in 14 days, no sales tax) before anyone saves them, then logs one row per changed leaf", async () => {
    const fresh = await apiDb()
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).billing).toEqual({ dueDays: 14, collectsSalesTax: false, salesTaxPercent: 0 })
    const out = await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "billing", value: { dueDays: 30, collectsSalesTax: true, salesTaxPercent: 8.8 } })
    expect(out.billing).toEqual({ dueDays: 30, collectsSalesTax: true, salesTaxPercent: 8.8 })
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).billing.dueDays).toBe(30)
    const log = (await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data
    expect(log.map((c) => c.field).sort()).toEqual(["billing.collectsSalesTax", "billing.dueDays", "billing.salesTaxPercent"])
    expect(log.find((c) => c.field === "billing.dueDays")).toMatchObject({ from: "14 days", to: "30 days" })
    expect(log.find((c) => c.field === "billing.collectsSalesTax")).toMatchObject({ from: "off", to: "on" })
    await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "billing", value: { dueDays: -1, collectsSalesTax: false, salesTaxPercent: 0 } })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "billing", value: { dueDays: 14, collectsSalesTax: true, salesTaxPercent: 90 } })).rejects.toMatchObject({ code: "invalid" })
    await fresh.close()
  })
  it("reads the Season Pass timing defaults before anyone saves them, keeps what is saved, logs one row per changed leaf and refuses a bad value", async () => {
    const fresh = await apiDb()
    // the three no screen shows yet
    const hidden = { blowoutRecommendedFrom: "10-08", blowoutRecommendedTo: "10-20", nextSeasonFrom: "11-01" }
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).seasonPass).toEqual({ exactWithinDays: 14, recommendedFrom: "05-01", recommendedTo: "05-15", ...hidden })
    const out = await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "seasonPass", value: { exactWithinDays: 21, recommendedFrom: "05-01", recommendedTo: "05-20" } })
    expect(out.seasonPass).toEqual({ exactWithinDays: 21, recommendedFrom: "05-01", recommendedTo: "05-20", ...hidden })
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).seasonPass.exactWithinDays).toBe(21)
    const log = (await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data
    expect(log.map((c) => c.field).sort()).toEqual(["seasonPass.exactWithinDays", "seasonPass.recommendedTo"])
    expect(log.find((c) => c.field === "seasonPass.exactWithinDays")).toMatchObject({ from: "14 days", to: "21 days" })
    expect(log.find((c) => c.field === "seasonPass.recommendedTo")).toMatchObject({ from: "May 15", to: "May 20" })
    for (const value of [{ exactWithinDays: 0, recommendedFrom: "05-01", recommendedTo: "05-15" }, { exactWithinDays: 61, recommendedFrom: "05-01", recommendedTo: "05-15" }, { exactWithinDays: 14, recommendedFrom: "05-15", recommendedTo: "05-01" }, { exactWithinDays: 14, recommendedFrom: "13-01", recommendedTo: "05-15" }])
      await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "seasonPass", value })).rejects.toMatchObject({ code: "invalid" })
    await fresh.close()
  })
  it("reads one closed day before a visit until anyone saves it, keeps what is saved, logs it in days and refuses a number outside 1 to 14", async () => {
    const fresh = await apiDb()
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).changeOnline).toEqual({ closedDays: 1 })
    expect(await loadCutoffDays(fresh, ORG)).toBe(1)
    const out = await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "changeOnline", value: { closedDays: 2 } })
    expect(out.changeOnline).toEqual({ closedDays: 2 })
    expect(await loadCutoffDays(fresh, ORG)).toBe(2)
    const log = (await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ field: "changeOnline.closedDays", from: "1 day", to: "2 days" })
    await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "changeOnline", value: { closedDays: 2 } })
    expect((await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data).toHaveLength(1)
    for (const value of [{ closedDays: 0 }, { closedDays: 15 }, { closedDays: 1.5 }, { closedDays: "2" }, {}])
      await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "changeOnline", value })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(fresh, writeKey), settingsUpdate, { section: "changeOnline", value: { closedDays: 3 } })).rejects.toMatchObject({ code: "forbidden" })
    await fresh.close()
  })
  it("reads the business's details at the seed until anyone saves them, keeps what is saved clean, logs one row per changed field and refuses a bad value", async () => {
    const fresh = await apiDb()
    const seed = { name: "Trailhead Lawn & Irrigation", phone: "+19706927270", email: "ryan@trailheadirrigation.com", street: "137 Morgan Circle North", city: "Erie", state: "CO", zip: "80516", contactName: "Ryan", website: "https://www.trailheadirrigation.com" }
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).company).toEqual(seed)
    expect(cutoffRefusal(await loadCompany(fresh, ORG))).toBe("This visit is within 24 hours, so it can't be changed online. Text or call Ryan at (970) 692-7270.")
    const out = await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: { ...seed, phone: "303.555.0199", email: " Office@Example.com ", state: "co", contactName: "Sam" } })
    expect(out.company).toEqual({ ...seed, phone: "+13035550199", email: "office@example.com", contactName: "Sam" })
    const log = (await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data
    expect(log.map((c) => c.field).sort()).toEqual(["company.contactName", "company.email", "company.phone"])
    expect(log.find((c) => c.field === "company.phone")).toMatchObject({ from: "(970) 692-7270", to: "(303) 555-0199" })
    // the saved details reach every server reader through loadCompany
    expect(cutoffRefusal(await loadCompany(fresh, ORG))).toBe("This visit is within 24 hours, so it can't be changed online. Text or call Sam at (303) 555-0199.")
    // a different name for the texts: saved when it is sent, kept as saved when a caller that does not know it leaves it out
    const without = out.company
    expect((await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: { ...out.company, textsName: "Front Range Sprinklers" } })).company.textsName).toBe("Front Range Sprinklers")
    expect((await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: without })).company.textsName).toBe("Front Range Sprinklers")
    expect((await loadCompany(fresh, ORG)).textsName).toBe("Front Range Sprinklers")
    // Website URL: https is added, a call that leaves it out keeps it, and what is not a web address is refused
    expect((await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: { ...without, website: "Example.com/" } })).company.website).toBe("https://example.com")
    expect((await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: { name: without.name, phone: without.phone, email: without.email, street: without.street, city: without.city, state: without.state, zip: without.zip, contactName: without.contactName } })).company.website).toBe("https://example.com")
    await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: { ...without, website: "not a site" } })).rejects.toMatchObject({ code: "invalid" })
    // the company's own name clears it, and a new company name then reaches the texts by itself
    expect((await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: { ...without, textsName: without.name } })).company).not.toHaveProperty("textsName")
    await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: { ...without, name: "Trailhead Sprinklers" } })
    expect((await loadCompany(fresh, ORG)).textsName).toBe("Trailhead Sprinklers")
    for (const bad of [{ phone: "555-0199" }, { email: "office@" }, { name: "  " }, { zip: "8051" }, { state: "Colorado" }, { textsName: "Trailhead Inc." }])
      await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "company", value: { ...seed, ...bad } })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(fresh, writeKey), settingsUpdate, { section: "company", value: seed })).rejects.toMatchObject({ code: "forbidden" })
    await fresh.close()
  })
  it("reads the service area at the seed until anyone saves it, logs one row per changed city, reaches every server reader and refuses a bad value", async () => {
    const fresh = await apiDb()
    const before = (await callApi(ctxFor(fresh, readKey), settingsGet, {})).serviceArea.zips
    expect(Object.keys(before)).toHaveLength(10)
    expect(before["80516"]).toBe("Erie")
    expect(serviceability({ town: "", state: "CO", zip: "80514" }, await loadServiceArea(fresh, ORG)).ok).toBe(false)
    const out = await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "serviceArea", value: { zips: { ...before, "80514": "Erie" } } })
    expect(out.serviceArea.zips["80514"]).toBe("Erie")
    const log = (await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data
    expect(log.map((c) => ({ field: c.field, from: c.from, to: c.to }))).toEqual([{ field: "serviceArea.Erie", from: "80516", to: "80514, 80516" }])
    expect(serviceability({ town: "", state: "CO", zip: "80514" }, await loadServiceArea(fresh, ORG))).toEqual({ ok: true, town: "Erie" })
    for (const bad of [{}, { "8051": "Erie" }, { "80302": "Boulder" }])
      await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "serviceArea", value: { zips: bad } })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(fresh, writeKey), settingsUpdate, { section: "serviceArea", value: { zips: before } })).rejects.toMatchObject({ code: "forbidden" })
    await fresh.close()
  })
  it("reads the Google review count at the seed, 39, until it is saved", async () => {
    const fresh = await apiDb()
    expect((await callApi(ctxFor(fresh, readKey), settingsGet, {})).reviewCount).toBe(39)
    expect(await loadReviewCount(fresh, ORG)).toBe(39)
    expect((await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "reviewCount", value: 41 })).reviewCount).toBe(41)
    expect(await loadReviewCount(fresh, ORG)).toBe(41)
    expect((await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data[0]).toMatchObject({ field: "reviewCount", from: "39", to: "41" })
    for (const bad of [-1, 1.5, "40"]) await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "reviewCount", value: bad })).rejects.toMatchObject({ code: "invalid" })
    await fresh.close()
  })
  it("reads what Jev may spend, saves another with one line in the log, and refuses one outside 0 to 100", async () => {
    const fresh = await apiDb()
    const at = (p: typeof adminKey) => ctxFor(fresh, p)
    expect((await callApi(at(readKey), settingsGet, {})).jev).toEqual({ monthlyUsd: 5 })
    expect((await callApi(at(adminKey), settingsUpdate, { section: "jev", value: { monthlyUsd: 7.5 } })).jev).toEqual({ monthlyUsd: 7.5 })
    expect((await callApi(at(readKey), settingsChangesList, {})).data[0]).toMatchObject({ field: "jev.monthlyUsd", from: "$5", to: "$7.50" })
    for (const bad of [-1, 101, "5"]) await expect(callApi(at(adminKey), settingsUpdate, { section: "jev", value: { monthlyUsd: bad } })).rejects.toMatchObject({ code: "invalid" })
    await fresh.close()
  })
  it("lists the ten messages the office edits before anyone saves one, then logs a changed message by name and refuses words that break a rule", async () => {
    const fresh = await apiDb()
    const before = (await callApi(ctxFor(fresh, readKey), settingsGet, {})).messages
    expect(before).toHaveLength(10)
    expect(before.map((m) => `${m.key}:${m.channel}`)).toContain("day-before:sms")
    const edited = before.map((m) => (m.key === "day-before" && m.channel === "sms" ? { ...m, body: "{who} is coming tomorrow, {day}." } : m))
    const out = await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "messages", value: edited })
    expect(out.messages.find((m) => m.key === "day-before" && m.channel === "sms")!.body).toBe("{who} is coming tomorrow, {day}.")
    const log = (await callApi(ctxFor(fresh, readKey), settingsChangesList, {})).data
    expect(log.map((c) => c.field)).toEqual(["messages.day-before.sms.body"])
    for (const body of ["Come {when}", "See you tomorrow!", "Come \u2014 tomorrow"]) {
      const error = await callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "messages", value: before.map((m) => (m.key === "date-set" && m.channel === "email" ? { ...m, body } : m)) }).catch((e: unknown) => e)
      expect(error).toMatchObject({ code: "invalid" })
    }
    await expect(callApi(ctxFor(fresh, adminKey), settingsUpdate, { section: "messages", value: [{ key: "receipt", channel: "email", body: "x", enabled: true }] })).rejects.toMatchObject({ code: "invalid" })
    await fresh.close()
  })
  it("needs the admin scope", async () => {
    await expect(callApi(ctxFor(db, writeKey), settingsUpdate, { section: "bufferPercentLate", value: 5 })).rejects.toMatchObject({ code: "forbidden" })
  })
  it("honours an Idempotency-Key", async () => {
    const ctx = { ...ctxFor(db, adminKey), idempotencyKey: "set-1" }
    await callApi(ctx, settingsUpdate, { section: "bufferPercentLate", value: 7 })
    await callApi(ctx, settingsUpdate, { section: "bufferPercentLate", value: 7 })
    expect((await callApi(ctxFor(db, readKey), settingsChangesList, {})).data.filter((c) => c.field === "bufferPercentLate")).toHaveLength(1)
  })
})
