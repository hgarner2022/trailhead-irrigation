// @vitest-environment node
// Who a booking tells, and when: the person who booked at somebody else's address, and a visit booked for tomorrow after the day-before run has gone (backend check, Dec 23 2026).
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { customerMessages } from "@/lib/scheduling/server/daily"
import { sendBookerMessage, type BookerPayload } from "@/lib/messaging/booker"
import { CUSTOMER_HOUR_UTC } from "@/lib/messaging/day-before"
import { TwilioRejectedError } from "@/lib/messaging/twilio"
import type { SendDeps } from "@/lib/messaging/send"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, ctxFor, customerPerson, ORG, owner, tech as techUser, writeKey } from "../../test-helpers"
import { ContactBlockedError } from "@/lib/contact-nobody"
import { timelineOf } from "@/lib/events/timeline"
import { customersGet } from "../customers/handlers"
import { eventsList } from "../events/handlers"
import { passesActivate, passesCreate } from "../passes/handlers"
import { passesSell } from "../passes/sell"
import { jobsGet } from "../portal/jobs"
import { visitsNotifyMove } from "../visits/notify"
import { visitsCreate } from "../visits/office"
import { scheduleSlots } from "../schedule/handlers"
import { visitsAreaDays, visitsGet, visitsMove, visitsPick } from "../visits/handlers"
import { bookingsCreate } from "./handlers"
import type { BookedOutput } from "./schemas"

const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
  vi.stubEnv("TWILIO_ACCOUNT_SID", "ACtest")
  vi.stubEnv("TWILIO_AUTH_TOKEN", "tok")
  vi.stubEnv("TWILIO_FROM", "+13035550000")
  db = await apiDb()
})
afterAll(() => { vi.unstubAllEnvs(); return db.close() })
beforeEach(() => { resetPublicRate(); reachable.mockResolvedValue(true); vi.stubEnv("TEXTS_PAUSED", ""); getStripe.mockReturnValue(stubStripe().stripe) })

const visitor: PublicPrincipal = { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }
const at = (now: string) => makeCtx(db, visitor, { now: new Date(now), clientIp: "203.0.113.5" })
const slots = async (now: string, from: string) => (await callApi(at(now), scheduleSlots, { service: "repair", town: "Erie", from, days: 45 })).data.flatMap((d) => d.starts.map((start) => ({ day: d.day, start })))
const input = (street: string, contact: Record<string, string>, over: Record<string, unknown> = {}) => ({
  clientKey: `told-${street.replace(/\W/g, "-")}-${contact.email}`, service: "repair", property: { address: street, zip: "80516", city: "Erie" },
  contact: { firstName: "Olga", lastName: "Oldowner", phone: "(303) 555-0111", ...contact }, consent: { termsAccepted: true, marketingEmail: true }, reach: "both", ...over,
})
const book = async (now: string, body: Record<string, unknown>) => (await callApi(at(now), bookingsCreate, body)) as BookedOutput
const toBooker = async (visitId: string) => (await db.select().from(s.queueItem).where(and(eq(s.queueItem.kind, "message"), eq(s.queueItem.key, `booker:${visitId}:email`)))).concat(await db.select().from(s.queueItem).where(eq(s.queueItem.key, `booker:${visitId}:sms`)))
const messagesOf = async (visitId: string) => (await db.select().from(s.messageLog).where(eq(s.messageLog.visitId, visitId))).map((m) => `${m.kind}:${m.channel}`).sort()
const fake = (over: Partial<SendDeps> = {}) => ({ email: vi.fn(async () => ({ id: "re" })), sms: vi.fn(async () => ({ id: "SM" })), findTexts: vi.fn(async () => []), smsConfigured: () => true, ...over }) as unknown as SendDeps & { email: ReturnType<typeof vi.fn>; sms: ReturnType<typeof vi.fn> }
/** What the pretend providers are handed for this visit's booker. */
async function sentToBooker(visitId: string, d = fake()) {
  for (const q of await toBooker(visitId)) await sendBookerMessage(db, ORG, q.payload as unknown as BookerPayload, d, { key: q.id })
  return { emails: d.email.mock.calls.map((c) => c[0] as { to: string; subject: string; text: string; html: string }), texts: d.sms.mock.calls.map((c) => c[0] as { to: string; body: string }) }
}

const NATE = { firstName: "Nate", lastName: "Newowner", email: "nate@example.com", phone: "(303) 555-0122" }

describe("a different email at an address on file", () => {
  let n = 0
  /** Olga's property with a gate code and a contact; then Nate books there. */
  async function nateBooks(over: Record<string, unknown> = {}, contact: Record<string, string> = NATE) {
    n++
    const NOW = new Date(Date.UTC(2027, 3, 20 + n, 14)).toISOString()
    const street = `${n} Told Way`
    const open = (await slots(NOW, "2027-05-03")).filter((x, i, all) => all.findIndex((y) => y.day === x.day) === i)
    const first = await book(NOW, input(street, { email: `olga${n}@example.com` }, open[0]))
    const [job] = await db.select().from(s.job).where(eq(s.job.id, first.jobId))
    await db.update(s.property).set({ gateCode: "4477#", contactName: "Olga Oldowner" }).where(eq(s.property.id, job!.propertyId))
    await db.update(s.customer).set({ cardBrand: "visa", cardLast4: "4242" }).where(eq(s.customer.id, job!.customerId))
    const out = await book(NOW, input(street, contact, { ...open[1], ...over }))
    return { out, first, street, customerId: job!.customerId }
  }

  it("sends the confirmation to the email and the phone they typed, and nothing of the customer on file is in it", async () => {
    const { out, street, first, customerId } = await nateBooks()
    const { emails, texts } = await sentToBooker(out.visitId)
    expect(emails.map((e) => e.to)).toEqual(["nate@example.com"])
    expect(texts.map((t) => t.to)).toEqual(["+13035550122"])
    expect(emails[0]!.subject).toMatch(/^Your sprinkler repair is booked for /)
    expect(emails[0]!.text).toContain("Hi Nate,")
    expect(emails[0]!.text).toContain(street)
    expect(emails[0]!.text).toContain("Need to change it? Text Ryan at (303) 555-0000.")
    expect(texts[0]!.body).toMatch(/^Hey, this is Ryan with Trailhead Lawn & Irrigation\. Your sprinkler repair is booked for [^?]* Reply STOP to opt out\.$/)
    // Everything handed to the providers and kept in the queue, less the random text that is the booker's own: their visit's id, the queue items' ids (the once-only keys) and the calendar link's
    // signature. A random id holds any four digits about once in a thousand, which failed this test by chance against the gate code and the card (Dec 26 2026); with those out, no other id may be left.
    const items = await toBooker(out.visitId)
    const all = [out.visitId, ...items.map((q) => q.id)].reduce((text, id) => text.split(id).join("(own id)"), JSON.stringify([emails, texts, items.map((q) => q.payload)])).replace(/token=[\w-]+/g, "token=(signed)")
    expect(all).toContain("/api/visits/(own id)/calendar.ics?token=(signed)")
    expect(all).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/)
    for (const theirs of ["Olga", "Oldowner", "olga", "555-0111", "5550111", "4477", "4242", "/account", first.visitId, customerId]) expect(all, theirs).not.toContain(theirs)
    // the customer on file is told as before, and the booker's messages are in nobody's story
    expect(await messagesOf(out.visitId)).toEqual(["booking-confirmation:email", "date-set:sms"])
    expect((await db.select().from(s.messageLog)).some((m) => m.to === "nate@example.com" || m.to === "+13035550122")).toBe(false)
  })

  it("leaves a line on the job for the office, never on the customer on file and never for a customer or a tech to read an address from", async () => {
    const { out, customerId } = await nateBooks()
    await sentToBooker(out.visitId)
    await sentToBooker(out.visitId) // the queue may run an item twice
    const NOW = "2027-05-01T14:00:00Z"
    const office = ctxFor(db, owner, NOW)
    const story = async (filter: Record<string, string>) => (await callApi(office, eventsList, { ...filter, limit: 50 })).data.filter((e) => e.kind === "message.sent")
    const lines = await story({ jobId: out.jobId })
    expect(lines.map((e) => e.detail).sort((a, b) => String(a.channel).localeCompare(String(b.channel)))).toEqual([
      { message: "booking-confirmation", channel: "email", status: "sent", name: "Nate", email: "nate@example.com" },
      { message: "date-set", channel: "sms", status: "sent", name: "Nate", phone: "+13035550122" },
    ])
    expect(await story({ visitId: out.visitId })).toHaveLength(2)
    expect(await story({ customerId })).toEqual([])
    // in the words the office already reads for a message
    expect(timelineOf(lines, []).map((l) => l.what).sort()).toEqual(["Email sent: booking confirmation", "Text sent: date set"])
    const record = await callApi(office, customersGet, { id: customerId })
    expect(record.email).toBe(`olga${n}@example.com`)
    expect(record.phone).toBe("+13035550111")
    expect(JSON.stringify(record.events)).not.toContain("nate@example.com")
    // the customer on file opens their visit: no events, no address
    const olga = ctxFor(db, customerPerson(customerId, "olga@example.com"), NOW)
    expect(JSON.stringify(await callApi(olga, jobsGet, { id: out.jobId }))).not.toMatch(/nate@example|Nate|message\.sent/)
    await expect(callApi(olga, eventsList, { jobId: out.jobId })).rejects.toMatchObject({ code: "forbidden" })
    // a tech on the visit reads that it went, not where
    const [booked] = await db.select().from(s.visit).where(eq(s.visit.id, out.visitId))
    await db.update(s.person).set({ email: techUser.email, role: "tech" }).where(eq(s.person.id, booked!.personId!))
    const tech = ctxFor(db, techUser, NOW)
    const seen = (await callApi(tech, eventsList, { visitId: out.visitId, limit: 50 })).data.filter((e) => e.kind === "message.sent")
    expect(seen).toHaveLength(2)
    for (const e of [...seen, ...((await callApi(tech, visitsGet, { id: out.visitId })).events ?? [])]) expect(JSON.stringify(e)).not.toMatch(/nate@example|5550122/)
  })

  it("says so when it could not go: held back by practice mode, or refused for good", async () => {
    const lineOf = async (jobId: string) => (await db.select().from(s.event).where(and(eq(s.event.jobId, jobId), eq(s.event.kind, "message.sent")))).map((e) => (e.detail as { status: string }).status)
    const held = await nateBooks({ reach: "email" })
    await sentToBooker(held.out.visitId, fake({ email: vi.fn(async () => { throw new ContactBlockedError("email") }) as never }))
    expect(await lineOf(held.out.jobId)).toEqual(["skipped"])
    const down = await nateBooks({ reach: "email" })
    const [q] = await toBooker(down.out.visitId)
    const broken = fake({ email: vi.fn(async () => { throw new Error("resend is down") }) as never })
    await expect(sendBookerMessage(db, ORG, q!.payload as unknown as BookerPayload, broken, { key: q!.id })).rejects.toThrow("resend is down")
    expect(await lineOf(down.out.jobId)).toEqual([])
    await expect(sendBookerMessage(db, ORG, q!.payload as unknown as BookerPayload, broken, { key: q!.id, final: true })).rejects.toThrow("resend is down")
    expect(await lineOf(down.out.jobId)).toEqual(["failed"])
  })

  it("goes once, by the way they chose", async () => {
    const byEmail = await nateBooks({ reach: "email" })
    expect(await sentToBooker(byEmail.out.visitId)).toMatchObject({ emails: [{ to: "nate@example.com" }], texts: [] })
    const byText = await nateBooks({ reach: "text" })
    expect(await sentToBooker(byText.out.visitId)).toMatchObject({ emails: [], texts: [{ to: "+13035550122" }] })
  })

  it("goes by email, once, when a text cannot go: paused, stopped, no sender, or Twilio refusing the account", async () => {
    vi.stubEnv("TEXTS_PAUSED", "on")
    expect(await sentToBooker((await nateBooks({ reach: "text" })).out.visitId)).toMatchObject({ emails: [{ to: "nate@example.com" }], texts: [] })
    expect(await sentToBooker((await nateBooks({ reach: "both" })).out.visitId)).toMatchObject({ emails: [{ to: "nate@example.com" }], texts: [] })
    vi.stubEnv("TEXTS_PAUSED", "")
    const stopped = await nateBooks({ reach: "text" }, { ...NATE, phone: "(303) 555-0133" })
    await db.insert(s.inboundMessage).values({ organizationId: ORG, fromPhone: "+13035550133", body: "STOP", twilioSid: "SMstop", keyword: "stop", receivedAt: new Date() })
    expect(await sentToBooker(stopped.out.visitId)).toMatchObject({ emails: [{ to: "nate@example.com" }], texts: [] })
    const none = await nateBooks({ reach: "text" })
    expect(await sentToBooker(none.out.visitId, fake({ smsConfigured: () => false }))).toMatchObject({ emails: [{ to: "nate@example.com" }], texts: [] })
    const refused = await nateBooks({ reach: "text" })
    expect((await sentToBooker(refused.out.visitId, fake({ sms: vi.fn(async () => { throw new TwilioRejectedError("401") }) as never }))).emails).toMatchObject([{ to: "nate@example.com" }])
  })

  it("does not text the same phone twice when the household shares it", async () => {
    const { out } = await nateBooks({ reach: "text" }, { ...NATE, phone: "(303) 555-0111" })
    expect(await messagesOf(out.visitId)).toEqual(["date-set:sms"])
    expect(await toBooker(out.visitId)).toEqual([])
  })

  it("sends nothing extra when the email is the one on file", async () => {
    const { first } = await nateBooks()
    expect(await toBooker(first.visitId)).toEqual([])
  })
})

describe("a visit booked for tomorrow", () => {
  const dayBefore = (visitId: string) => db.select().from(s.messageLog).where(and(eq(s.messageLog.visitId, visitId), eq(s.messageLog.kind, "day-before")))
  const tomorrow = async (now: string, day: string) => (await slots(now, day)).filter((x) => x.day === day)

  it("knows the hour the customer run starts from vercel.json", () => {
    const crons = (JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] }).crons
    expect(crons.find((c) => c.path === "/api/cron/customer-hour")!.schedule).toBe(`0 ${CUSTOMER_HOUR_UTC} * * *`)
  })

  it("after today's run gets its day-before message at once, and the next run adds none", async () => {
    // Wednesday, June 2 at 2 pm in Colorado; the run was at 9
    const NOW = "2027-06-02T20:00:00Z"
    const [slot] = await tomorrow(NOW, "2027-06-03")
    const out = await book(NOW, input("1 Tomorrow Ct", { email: "tomorrow1@example.com" }, slot))
    expect(await dayBefore(out.visitId)).toMatchObject([{ key: `${out.visitId}-2027-06-03`, channel: "sms" }])
    // a run that starts late in its hour, or a hand run the same day
    await customerMessages(db, new Date("2027-06-02T21:00:00Z"))
    expect(await dayBefore(out.visitId)).toHaveLength(1)
  })

  it("late in the evening, when it is already tomorrow in UTC, still counts as after the run", async () => {
    const NOW = "2027-06-04T03:00:00Z" // 9 pm on Thursday, June 3
    const [slot] = await tomorrow(NOW, "2027-06-04")
    const out = await book(NOW, input("2 Tomorrow Ct", { email: "tomorrow2@example.com" }, slot))
    expect(await dayBefore(out.visitId)).toHaveLength(1)
  })

  it("before the run, or for a later day, waits for the run", async () => {
    const NOW = "2027-06-07T13:00:00Z" // 7 am
    const [slot] = await tomorrow(NOW, "2027-06-08")
    const out = await book(NOW, input("3 Tomorrow Ct", { email: "tomorrow3@example.com" }, slot))
    expect(await dayBefore(out.visitId)).toEqual([])
    await customerMessages(db, new Date("2027-06-07T15:20:00Z"))
    expect(await dayBefore(out.visitId)).toHaveLength(1)
    const LATE = "2027-06-07T20:00:00Z"
    const later = (await slots(LATE, "2027-06-10"))[0]!
    const far = await book(LATE, input("4 Tomorrow Ct", { email: "tomorrow4@example.com" }, later))
    expect(await dayBefore(far.visitId)).toEqual([])
  })

  it("a customer who moves their own visit to tomorrow gets it too", async () => {
    const NOW = "2027-06-14T20:00:00Z"
    const out = await book(NOW, input("5 Tomorrow Ct", { email: "tomorrow5@example.com" }, (await slots(NOW, "2027-06-21"))[0]!))
    const [job] = await db.select().from(s.job).where(eq(s.job.id, out.jobId))
    const me = ctxFor(db, customerPerson(job!.customerId, "tomorrow5@example.com"), NOW)
    const offer = (await callApi(me, visitsAreaDays, { id: out.visitId, count: 5 })).offers.find((o) => o.day === "2027-06-15")
    expect(offer).toBeTruthy()
    await callApi(me, visitsPick, { id: out.visitId, day: offer!.day, start: offer!.slots[0]!.start })
    expect(await dayBefore(out.visitId)).toMatchObject([{ key: `${out.visitId}-2027-06-15` }])
  })
  describe("by the office, only where the office tells the customer", () => {
    const NOW = "2027-05-17T20:00:00Z" // Monday, 2 pm in Colorado; tomorrow is May 18
    const [TOMORROW, FRIDAY] = ["2027-05-18", "2027-05-21"]
    const office = (now = NOW) => ctxFor(db, writeKey, now)
    let n = 0
    const newCustomer = () => ({ firstName: "Oma", lastName: "Office", email: `oma${++n}@example.com`, phone: "303-555-0177", property: { address: `${n} Office Way`, town: "Erie" } })
    const create = (over: Record<string, unknown>, now = NOW) => callApi(office(now), visitsCreate, { newCustomer: newCustomer(), kind: "repair", confirm: true, ...over })
    const move = async (id: string, over: Record<string, unknown>) => callApi(office(), visitsMove, { id, confirm: true, personId: (await db.select().from(s.visit).where(eq(s.visit.id, id)))[0]!.personId!, ...over })

    it("a new job for tomorrow, once; a later day or before the run waits for the run", async () => {
      const visit = await create({ scheduledOn: TOMORROW, startTime: "10:00" })
      expect(await dayBefore(visit.id)).toMatchObject([{ key: `${visit.id}-${TOMORROW}` }])
      await customerMessages(db, new Date("2027-05-17T21:00:00Z"))
      expect(await dayBefore(visit.id)).toHaveLength(1)
      expect(await dayBefore((await create({ scheduledOn: FRIDAY, startTime: "10:00" })).id)).toEqual([])
      expect(await dayBefore((await create({ scheduledOn: TOMORROW, startTime: "12:00" }, "2027-05-17T13:00:00Z")).id)).toEqual([])
    })

    it("a move to tomorrow tells only with the text: a quiet move sends nothing, and Notify the customer sends it then", async () => {
      const visit = await create({ scheduledOn: FRIDAY, startTime: "13:00" })
      const before = await messagesOf(visit.id)
      await move(visit.id, { scheduledOn: TOMORROW, startTime: "13:00" })
      expect(await messagesOf(visit.id)).toEqual(before)
      await callApi(office(), visitsNotifyMove, { id: visit.id })
      expect(await dayBefore(visit.id)).toHaveLength(1)
      const told = await create({ scheduledOn: FRIDAY, startTime: "14:00" })
      await move(told.id, { scheduledOn: TOMORROW, startTime: "14:00", notify: true })
      expect(await dayBefore(told.id)).toHaveLength(1)
      // moved again, and told again: the day-before message for that day has gone
      await move(told.id, { scheduledOn: TOMORROW, startTime: "15:00", notify: true })
      expect(await dayBefore(told.id)).toHaveLength(1)
    })

    it("a Season Pass sold by the office with a visit tomorrow", async () => {
      const pass = await callApi(office(), passesSell, { newCustomer: newCustomer(), zones: 8, paysBy: "at-visit", termsAccepted: true, days: { "turn-on": TOMORROW } })
      const visit = pass.visits.find((v) => v.kind === "turn-on")!
      expect(visit.scheduledOn).toBe(TOMORROW)
      expect(await dayBefore(visit.id)).toMatchObject([{ key: `${visit.id}-${TOMORROW}` }])
      const later = await callApi(office(), passesSell, { newCustomer: newCustomer(), zones: 8, paysBy: "at-visit", termsAccepted: true, days: { "turn-on": FRIDAY } })
      expect(await dayBefore(later.visits.find((v) => v.kind === "turn-on")!.id)).toEqual([])
    })

    const slotsForTurnOn = async () => (await callApi(office(), scheduleSlots, { service: "turn-on-8", town: "Erie", from: TOMORROW, days: 1 })).data.flatMap((d) => d.starts.map((start) => ({ kind: "turn-on" as const, day: d.day, start })))
    it("the older checkout, once however often it is finished", async () => {
      const [slot] = await slotsForTurnOn()
      const pass = await callApi(at(NOW), passesCreate, { customer: { firstName: "Cleo", lastName: "Checkout", email: "cleo@example.com", phone: "(303) 555-0188" }, property: { address: "8 Checkout Ct", town: "Erie", state: "CO", zip: "80516" }, zones: 8, days: [slot!] })
      const visit = pass.visits.find((v) => v.kind === "turn-on")!
      expect(await dayBefore(visit.id)).toEqual([])
      getStripe.mockReturnValue(stubStripe({ sessions: { cs_t: completeSession("cs_t", { purpose: "pass-setup", passId: pass.id }, { customer: "cus_cleo" }) } }).stripe)
      for (let i = 0; i < 2; i++) await callApi(office(), passesActivate, { id: pass.id, setupSessionId: "cs_t" })
      expect(await dayBefore(visit.id)).toMatchObject([{ key: `${visit.id}-${TOMORROW}` }])
    })
  })
})
