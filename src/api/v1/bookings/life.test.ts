// @vitest-environment node
// One booking from the public form through its whole life, and what every table holds after each step (backend check, Dec 23 2026; docs/DATA_MODEL.md).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PersonPrincipal, PublicPrincipal } from "@/lib/auth/types"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { adminKey, apiDb, ctxFor, customerPerson, ORG, writeKey } from "../../test-helpers"
import { paymentsChargeCard } from "../payments/charge"
import { paymentsRefund } from "../payments/handlers"
import { visitsCancelSelf } from "../portal/cancel"
import { scheduleHold, scheduleSlots } from "../schedule/handlers"
import { scheduleTimeOffAdd } from "../schedule/time-off"
import { visitsAreaDays, visitsPick } from "../visits/handlers"
import { visitsMarkClosed } from "../visits/money"
import { bookingsCreate } from "./handlers"
import type { BookedOutput } from "./schemas"

const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
})
afterAll(() => db.close())
beforeEach(() => { resetPublicRate(); reachable.mockResolvedValue(true); getStripe.mockReturnValue(stubStripe().stripe) })

const visitor: PublicPrincipal = { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }
const at = (now: string, ip = "203.0.113.5") => makeCtx(db, visitor, { now: new Date(now), clientIp: ip })
const slots = async (now: string, service: string, from: string, zones?: number, ip?: string) =>
  (await callApi(at(now, ip), scheduleSlots, { service, town: "Erie", from, days: 45, ...(zones ? { zones } : {}) })).data.flatMap((d) => d.starts.map((start) => ({ day: d.day, start })))
const input = (street: string, email: string, over: Record<string, unknown> = {}) => ({
  clientKey: `life-${street.replace(/\W/g, "-")}`, service: "repair", property: { address: street, zip: "80516", city: "Erie" },
  contact: { firstName: "Lee", lastName: "Life", email, phone: "(303) 555-0101" }, consent: { termsAccepted: true, marketingEmail: true }, reach: "both", ...over,
})
const book = async (now: string, body: Record<string, unknown>, ip?: string) => (await callApi(at(now, ip), bookingsCreate, body)) as BookedOutput

/** Every row a job owns, in every table that names one. */
async function rowsOf(jobId: string, customerId: string) {
  return {
    jobs: await db.select().from(s.job).where(eq(s.job.customerId, customerId)),
    properties: await db.select().from(s.property).where(eq(s.property.customerId, customerId)),
    lines: await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, jobId)),
    visits: await db.select().from(s.visit).where(eq(s.visit.jobId, jobId)),
    events: (await db.select().from(s.event).where(eq(s.event.customerId, customerId))).map((e) => e.kind).sort(),
    messages: (await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, customerId))).map((m) => `${m.kind}:${m.channel}`).sort(),
    charges: await db.select().from(s.charge).where(eq(s.charge.jobId, jobId)),
    invoices: await db.select().from(s.invoice).where(eq(s.invoice.jobId, jobId)),
    consents: await db.select().from(s.consent).where(eq(s.consent.customerId, customerId)),
  }
}

describe("a repair booked online, moved, done, charged and refunded", () => {
  it("leaves each table with exactly the rows its story says", async () => {
    const NOW = "2027-04-20T15:00:00Z"
    const [open] = (await slots(NOW, "repair", "2027-04-26")).filter((x) => x.day > "2027-04-26")
    const body = input("1 Life Lane", "lee.life@example.com", { ...open, note: "Gate on the left", card: { choice: "saved", setupSessionId: "cs_life" } })
    getStripe.mockReturnValue(stubStripe({ sessions: { cs_life: completeSession("cs_life", { purpose: "booking-setup", bookingKey: body.clientKey }, { customer: "cus_life" }) } }).stripe)
    await callApi(at(NOW), scheduleHold, { bookingKey: body.clientKey, slots: [{ kind: "repair", service: "repair", town: "Erie", day: open!.day, start: open!.start }] })
    expect(await db.select().from(s.slotHold)).toHaveLength(1)
    const out = await book(NOW, body)
    expect(await db.select().from(s.slotHold)).toEqual([])
    const [job] = await db.select().from(s.job).where(eq(s.job.id, out.jobId))
    const customerId = job!.customerId
    let r = await rowsOf(out.jobId, customerId)
    expect(r.jobs).toHaveLength(1)
    expect(r.properties).toHaveLength(1)
    expect(r.consents).toHaveLength(1)
    expect(r.lines).toMatchObject([{ name: "Sprinkler repair", quantity: 1, unitPrice: 145, visitId: out.visitId, cancelledAt: null }])
    expect(r.visits).toMatchObject([{ status: "scheduled", scheduledOn: open!.day, startTime: open!.start, startChosenBy: "customer" }])
    expect(r.events).toEqual(["card.saved", "consent", "job.sold", "note", "visit.scheduled"])
    expect(r.messages).toEqual(["booking-confirmation:email", "date-set:sms"])
    expect([r.charges, r.invoices]).toEqual([[], []])
    expect(await db.select().from(s.idempotency).where(eq(s.idempotency.key, `booking:${body.clientKey}`))).toHaveLength(1)

    // the customer moves it to another day and time
    const me = ctxFor(db, customerPerson(customerId, "lee.life@example.com"), "2027-04-21T15:00:00Z")
    const offer = (await callApi(me, visitsAreaDays, { id: out.visitId, count: 5 })).offers.find((o) => o.day > open!.day)!
    await callApi(me, visitsPick, { id: out.visitId, day: offer.day, start: offer.slots.at(-1)!.start })
    r = await rowsOf(out.jobId, customerId)
    expect(r.visits).toMatchObject([{ status: "scheduled", scheduledOn: offer.day, startTime: offer.slots.at(-1)!.start, startChosenBy: "customer" }])
    expect(r.messages).toEqual(["booking-confirmation:email", "date-moved:sms", "date-set:sms"])

    // the office does it and charges the card once, then gives it back once
    const after = `${offer.day}T22:00:00Z`
    await callApi(ctxFor(db, writeKey, after), visitsMarkClosed, { id: out.visitId })
    expect(await db.select().from(s.charge).where(eq(s.charge.jobId, out.jobId))).toEqual([])
    const paid = await callApi(ctxFor(db, adminKey, after), paymentsChargeCard, { visitId: out.visitId })
    await callApi(ctxFor(db, adminKey, after), paymentsRefund, { paymentId: paid.id })
    r = await rowsOf(out.jobId, customerId)
    expect(r.charges.map((c) => [c.amount, c.status, c.paidOn, c.visitId === out.visitId]).sort()).toEqual([[-145, "succeeded", offer.day, true], [145, "succeeded", offer.day, true]].sort())
    expect(r.messages.filter((m) => /receipt|refund/.test(m))).toHaveLength(2)
    expect(r.invoices).toEqual([])
    // nothing points at a row that is not there
    for (const e of await db.select().from(s.event).where(eq(s.event.customerId, customerId))) {
      if (e.jobId) expect(e.jobId).toBe(out.jobId)
      if (e.visitId) expect(e.visitId).toBe(out.visitId)
    }
  })

  it("a customer's cancel clears the day, cancels the line and the job, tells them once and gives the time back", async () => {
    const NOW = "2027-04-20T21:00:00Z"
    const open = (await slots(NOW, "repair", "2027-04-26")).at(-1)!
    const out = await book(NOW, input("2 Life Lane", "cancel.life@example.com", { ...open }))
    expect((await slots(NOW, "repair", "2027-04-26")).filter((x) => x.day === open.day && x.start === open.start).length).toBeLessThanOrEqual(1)
    const [job] = await db.select().from(s.job).where(eq(s.job.id, out.jobId))
    const me = ctxFor(db, customerPerson(job!.customerId, "cancel.life@example.com"), "2027-04-21T15:00:00Z")
    const presses = await Promise.all([callApi(me, visitsCancelSelf, { id: out.visitId }), callApi(me, visitsCancelSelf, { id: out.visitId })])
    expect(presses.map((p) => p.status)).toEqual(["cancelled", "cancelled"])
    const r = await rowsOf(out.jobId, job!.customerId)
    expect(r.visits).toMatchObject([{ status: "cancelled", scheduledOn: null, startTime: null, startChosenBy: null, personId: null }])
    expect(r.lines[0]!.cancelledAt).not.toBeNull()
    expect(r.jobs[0]!.cancelledAt).not.toBeNull()
    expect(r.messages.filter((m) => m.startsWith("visit-cancelled"))).toHaveLength(1)
    expect(r.events.filter((e) => e === "visit.cancelled")).toHaveLength(1)
    expect(await slots(NOW, "repair", "2027-04-26")).toContainEqual(open)
  })
})

describe("edges of the offer and the hold", () => {
  const hold = (now: string, ip: string, key: string, slot: { day: string; start: string }) => callApi(at(now, ip), scheduleHold, { bookingKey: key, slots: [{ kind: "repair", service: "repair", town: "Erie", ...slot }] })

  it("a time somebody holds is refused to anyone else until it runs out, then the late holder is refused, never double booked", async () => {
    await db.delete(s.slotHold)
    const NOW = "2027-04-22T15:00:00Z"
    const slot = (await slots(NOW, "repair", "2027-05-03"))[0]!
    // hold every person's copy of the start, so nobody else can be offered it
    const people = (await db.select().from(s.person)).length
    for (let i = 0; i < people; i++) await hold(NOW, `203.0.113.${20 + i}`, `key-hold-${i}`, slot).catch(() => null)
    await expect(book(NOW, input("3 Life Lane", "held.life@example.com", { ...slot }), "203.0.113.99")).rejects.toMatchObject({ code: "unprocessable" })
    expect(await db.select().from(s.customer).where(eq(s.customer.email, "held.life@example.com"))).toEqual([])
    const later = "2027-04-22T15:11:00Z"
    const out = await book(later, input("4 Life Lane", "after.life@example.com", { ...slot }), "203.0.113.98")
    expect(out).toMatchObject({ day: slot.day, start: slot.start })
  })

  it("two callers racing for one start with one person free: one books, and nothing of the other stays", async () => {
    await db.delete(s.slotHold)
    const NOW = "2027-04-22T20:00:00Z"
    const [ryan, ...rest] = (await db.select().from(s.person)).filter((p) => p.active && p.truck)
    await db.update(s.person).set({ active: false }).where(eq(s.person.id, rest[0]!.id))
    try {
      const slot = (await slots(NOW, "repair", "2027-05-10"))[2]!
      const both = await Promise.allSettled([
        book(NOW, input("5 Race Lane", "race.one@example.com", { ...slot }), "203.0.113.41"),
        book(NOW, input("6 Race Lane", "race.two@example.com", { ...slot }), "203.0.113.42"),
      ])
      expect(both.map((b) => b.status).sort()).toEqual(["fulfilled", "rejected"])
      expect(await db.select().from(s.visit).where(and(eq(s.visit.personId, ryan!.id), eq(s.visit.scheduledOn, slot.day), eq(s.visit.startTime, slot.start)))).toHaveLength(1)
      expect([...(await db.select().from(s.customer).where(eq(s.customer.email, "race.one@example.com"))), ...(await db.select().from(s.customer).where(eq(s.customer.email, "race.two@example.com")))]).toHaveLength(1)
    } finally {
      await db.update(s.person).set({ active: true }).where(eq(s.person.id, rest[0]!.id))
    }
  })

  it("a day off is offered to nobody, and the last start of a day ends inside the person's hours", async () => {
    const NOW = "2027-04-23T15:00:00Z"
    const people = (await db.select().from(s.person)).filter((p) => p.active && p.truck)
    const day = (await slots(NOW, "repair", "2027-05-17"))[0]!.day
    for (const p of people) await callApi(ctxFor(db, adminKey, NOW), scheduleTimeOffAdd, { personId: p.id, fromDay: day })
    const open = await slots(NOW, "repair", "2027-05-17")
    expect(open.filter((x) => x.day === day)).toEqual([])
    await expect(book(NOW, input("7 Off Lane", "off.life@example.com", { day, start: "09:00" }))).rejects.toMatchObject({ code: "unprocessable" })
    const last = open.map((x) => x.start).sort().at(-1)!
    const [repair] = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "repair")))
    const ends = Number(last.slice(0, 2)) * 60 + Number(last.slice(3)) + repair!.slotMinutes
    expect(ends).toBeLessThanOrEqual(Math.max(...people.map((p) => { const h = p.hoursEnd ?? "17:00"; return Number(h.slice(0, 2)) * 60 + Number(h.slice(3)) })))
  })

  it("a service switched off while the form is open is refused and nothing is made", async () => {
    const NOW = "2027-04-24T15:00:00Z"
    const slot = (await slots(NOW, "repair", "2027-05-24"))[0]!
    await db.update(s.service).set({ active: false }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "repair")))
    try {
      await expect(book(NOW, input("8 Off Lane", "switched@example.com", { ...slot }))).rejects.toMatchObject({ code: "unprocessable" })
      expect(await db.select().from(s.customer).where(eq(s.customer.email, "switched@example.com"))).toEqual([])
    } finally {
      await db.update(s.service).set({ active: true }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "repair")))
    }
  })

  it("offers the same wall-clock hours on both sides of a clock change, and reads the day in Mountain time late at night", async () => {
    // Clocks go back on Sunday, November 7, 2027. 05:30 UTC on the 4th is 11:30 pm on Wednesday the 3rd in Colorado, so tomorrow is the 4th.
    const open = await slots("2027-11-04T05:30:00Z", "repair", "2027-11-04")
    expect(open[0]!.day).toBe("2027-11-04")
    const hours = (day: string) => open.filter((x) => x.day === day).map((x) => x.start)
    expect(hours("2027-11-05")).toEqual(hours("2027-11-09"))
  })

  it("a service whose dates wrap New Year is offered on both sides of it and nowhere else", async () => {
    const one = and(eq(s.service.organizationId, ORG), eq(s.service.key, "repair"))
    await db.update(s.service).set({ bookableFrom: "12-20", bookableTo: "01-10" }).where(one)
    try {
      const days = [...new Set((await slots("2027-12-01T17:00:00Z", "repair", "2027-12-02")).map((x) => x.day))]
      expect(days.length).toBeGreaterThan(0)
      for (const d of days) expect(d >= "2027-12-20" && d <= "2028-01-10").toBe(true)
      expect(days.some((d) => d >= "2028-01-01")).toBe(true)
    } finally {
      await db.update(s.service).set({ bookableFrom: null, bookableTo: null }).where(one)
    }
  })

  it("prices a blowout by its zones and freezes that price on the line", async () => {
    const NOW = "2027-10-04T15:00:00Z"
    for (const [i, [zones, price]] of ([[6, 95], [7, 105], [12, 155]] as const).entries()) {
      const slot = (await slots(NOW, "fall-blowout", "2027-10-06", zones).catch(async () => slots(NOW, "blowout", "2027-10-06", zones)))[i * 6]!
      const key = (await db.select().from(s.service).where(eq(s.service.kind, "blowout")))[0]!.key
      const out = await book(NOW, input(`${20 + i} Zone Lane`, `zones${zones}@example.com`, { ...slot, service: key, zones }), `203.0.113.${60 + i}`)
      expect(out.price).toBe(price)
      expect(await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, out.jobId))).toMatchObject([{ unitPrice: price, quantity: 1 }])
    }
  })
})

describe("one visit's link", () => {
  it("opens that visit and no other of the same customer", async () => {
    const NOW = "2027-04-25T15:00:00Z"
    const open = await slots(NOW, "repair", "2027-05-10")
    const a = await book(NOW, input("30 Link Lane", "link.life@example.com", { ...open[0], clientKey: "life-link-a" }))
    const b = await book(NOW, input("30 Link Lane", "link.life@example.com", { ...open.find((x) => x.day > open[0]!.day), clientKey: "life-link-b" }))
    const [job] = await db.select().from(s.job).where(eq(s.job.id, a.jobId))
    const link: PersonPrincipal = { ...customerPerson(job!.customerId, "link.life@example.com"), onlyVisitId: a.visitId }
    await expect(callApi(ctxFor(db, link, NOW), visitsCancelSelf, { id: b.visitId })).rejects.toBeTruthy()
    expect((await db.select().from(s.visit).where(eq(s.visit.id, b.visitId)))[0]!.status).toBe("scheduled")
    expect((await callApi(ctxFor(db, link, NOW), visitsCancelSelf, { id: a.visitId })).status).toBe("cancelled")
  })
})
