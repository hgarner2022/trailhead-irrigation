import { messageChannel } from "@/lib/messaging/queue"
// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq, and } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { applyCardUpdate } from "@/lib/stripe/card-update"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, customerPerson, eventsOf, mentions, passJobOf, readKey, writeKey } from "../../test-helpers"
import { customersCreate } from "../customers/handlers"
import { invoicesGet, invoicesList, invoicesSend } from "../invoices/handlers"
import { paymentsRecord } from "../payments/handlers"
import { cutoffAt } from "@/lib/portal/change-day"
import { timePhrase } from "@/lib/portal/words"
import { visitsAreaDays, visitsMove, visitsPick } from "../visits/handlers"
import { visitsCreate } from "../visits/office"
import { jobsGet, jobsList } from "./jobs"
import { customersMe, customersStartCardUpdate, customersUpdateSelf, propertiesUpdateSelf } from "./me"
import { paymentsReceipt } from "./receipt"

const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

let db: TestDb
let dana: string // a customer with one-off jobs and no pass
let andrea: string // a pass holder
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  getStripe.mockReturnValue(stubStripe().stripe)
  db = await apiDb()
  dana = (await callApi(ctxFor(db, writeKey), customersCreate, { firstName: "Dana", lastName: "Quill", email: "dana@example.com", phone: "970-555-0142", property: { address: "12 Cottonwood Way", town: "Erie" } })).id
  andrea = (await passJobOf(db, "p3")).customerId
  await db.update(s.customer).set({ email: "andrea@example.com" }).where(eq(s.customer.id, andrea))
})
afterAll(() => db.close())
beforeEach(() => getStripe.mockReturnValue(stubStripe().stripe))

const me = (id: string, now = "2027-05-07T20:00:00Z") => ctxFor(db, customerPerson(id, `${id}@example.com`), now)
const office = (now = "2027-05-07T20:00:00Z") => ctxFor(db, writeKey, now)

/** A repair that is done, with what it owes, for the customer. */
let n = 0
/** The next weekday from June 1, so no two visits fight over one person's day. */
const nextDay = () => {
  let d = new Date(Date.UTC(2027, 5, 1 + n++))
  while ([0, 6].includes(d.getUTCDay())) d = new Date(Date.UTC(2027, 5, 1 + n++))
  return d.toISOString().slice(0, 10)
}
async function doneRepair(customerId: string, price = 145) {
  const day = nextDay()
  const v = await callApi(office(), visitsCreate, { customerId, kind: "repair", scheduledOn: day, price })
  await db.update(s.visit).set({ status: "completed", completedOn: day }).where(eq(s.visit.id, v.id))
  return v
}

describe("jobs.list and jobs.get", () => {
  it("lists a customer with one-off jobs and no pass: the job, its line, its visit by first name, what is owed and an open invoice with a signed pay link", async () => {
    const v = await doneRepair(dana)
    const inv = await callApi(office(), invoicesSend, { jobId: v.jobId })
    const { data } = await callApi(me(dana), jobsList, {})
    const job = data.find((j) => j.id === v.jobId)!
    expect(job).toMatchObject({ kind: "repair", name: "Sprinkler repair", passId: null, stage: "done", total: 145, money: { paid: 0, owed: 145, words: "Invoice sent" } })
    expect(job.visits).toMatchObject([{ id: v.id, kind: "repair", name: "Sprinkler repair", status: "completed", reschedule: "no", cancel: "no" }])
    expect(job.visits[0]!.completedOn).toBe(job.visits[0]!.scheduledOn) // a done visit carries the day it was done
    expect(job.invoices).toMatchObject([{ id: inv.id, status: "sent", total: 145, paidOn: null }])
    expect(job.invoices[0]!.payUrl).toMatch(new RegExp(`^/pay/${inv.id}\\?token=`))
    expect(data.every((j) => j.passId === null)).toBe(true)
  })

  it("names the person on a visit by first name only when the person has a first and last name; a label like Second truck reads as no one", async () => {
    const v = await doneRepair(dana)
    // Ryan names who is coming in the day-before text: until that message exists no person is shown.
    const [row] = await db.select().from(s.visit).where(eq(s.visit.id, v.id))
    await db.insert(s.messageLog).values({ organizationId: row!.organizationId, customerId: dana, visitId: v.id, channel: "sms", kind: "day-before", key: `${v.id}-${row!.scheduledOn}`, to: "970-555-0142", body: "x", status: "queued" })
    const first = async () => (await callApi(me(dana), jobsList, {})).data.find((j) => j.id === v.jobId)!.visits[0]!.personFirstName
    await db.update(s.person).set({ name: "Second truck" }).where(eq(s.person.id, "person_truck-2"))
    await db.update(s.visit).set({ personId: "person_truck-2" }).where(eq(s.visit.id, v.id))
    expect(await first()).toBeNull()
    await db.update(s.person).set({ name: "Second" }).where(eq(s.person.id, "person_truck-2"))
    expect(await first()).toBeNull()
    await db.update(s.person).set({ name: "Sam Okafor" }).where(eq(s.person.id, "person_truck-2"))
    expect(await first()).toBe("Sam")
  })

  it("never carries a note, an event, a Jobber link, a surname or a voided invoice", async () => {
    const v = await doneRepair(dana)
    await db.insert(s.event).values({ id: "evt-note", organizationId: v.customerId ? (await db.select().from(s.customer).where(eq(s.customer.id, dana)))[0]!.organizationId : "", about: "job", aboutId: v.jobId, customerId: dana, jobId: v.jobId, kind: "note", detail: { text: "gate sticks, owner is grumpy" }, who: "ryan@example.com" })
    const sent = await callApi(office(), invoicesSend, { jobId: v.jobId })
    await db.update(s.invoice).set({ cancelledAt: new Date("2027-05-08T12:00:00Z") }).where(eq(s.invoice.id, sent.id))
    const text = JSON.stringify(await callApi(me(dana), jobsList, {}))
    expect(text).not.toContain("grumpy")
    expect(text).not.toContain("jobberRequestUrl")
    expect(text).not.toContain("events")
    const job = (await callApi(me(dana), jobsGet, { id: v.jobId }))
    expect(job.invoices).toEqual([])
  })

  it("gives a read-only key no check number, card receipt link or pay link, and refuses it the receipt", async () => {
    const v = await doneRepair(dana, 60)
    const pay = await callApi(office(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 20, method: "check", reference: "9911" })
    const open = await doneRepair(dana, 70)
    await callApi(office(), invoicesSend, { jobId: open.jobId })
    const asKey = (await callApi(ctxFor(db, readKey), jobsList, { customerId: dana })).data
    expect(mentions(JSON.stringify(asKey), "9911")).toBe(false)
    expect(JSON.stringify(asKey)).not.toContain("/pay/")
    const asCustomer = JSON.stringify((await callApi(me(dana), jobsList, {})).data)
    expect(asCustomer).toContain("9911")
    expect(asCustomer).toContain("/pay/")
    await expect(callApi(ctxFor(db, readKey), paymentsReceipt, { id: pay.id })).rejects.toMatchObject({ code: "forbidden" })
    expect(await callApi(office(), paymentsReceipt, { id: pay.id })).toMatchObject({ reference: "9911" })
  })

  it("lists a pass holder's pass as a job, with its visits and its pass id", async () => {
    const { data } = await callApi(me(andrea), jobsList, {})
    const pass = data.find((j) => j.kind === "pass")!
    expect(pass).toMatchObject({ name: expect.stringMatching(/^Season Pass 20\d\d$/), passId: pass.id })
    expect(pass.visits.map((x) => x.kind)).toContain("turn-on")
  })

  it("refuses another customer's job and list, and a key with no customer to ask about", async () => {
    const v = await doneRepair(dana)
    await expect(callApi(me(andrea), jobsGet, { id: v.jobId })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(me(andrea), jobsList, { customerId: dana })).resolves.toMatchObject({ data: expect.not.arrayContaining([expect.objectContaining({ id: v.jobId })]) })
    await expect(callApi(ctxFor(db, readKey), jobsList, {})).rejects.toMatchObject({ code: "invalid" })
    expect((await callApi(ctxFor(db, readKey), jobsList, { customerId: dana })).data.map((j) => j.id)).toContain(v.jobId)
    await expect(callApi(me(andrea), jobsGet, { id: "nope" })).rejects.toMatchObject({ code: "not_found" })
  })

  it("reads each payment with its receipt and leaves out one that failed", async () => {
    const v = await doneRepair(dana, 80)
    await callApi(office(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 80, method: "check", reference: "1042" })
    await db.insert(s.charge).values({ id: "failed-1", organizationId: (await db.select().from(s.customer).where(eq(s.customer.id, dana)))[0]!.organizationId, jobId: v.jobId, customerId: dana, visitId: v.id, amount: 80, method: "card_on_file", status: "failed", attempt: 2 })
    const job = await callApi(me(dana), jobsGet, { id: v.jobId })
    expect(job.payments).toMatchObject([{ amount: 80, method: "check", reference: "1042" }])
    expect(job.money).toMatchObject({ paid: 80, owed: 0, words: "Paid" })
  })
})

describe("invoices.list and invoices.get for a customer", () => {
  it("lists only the customer's own invoices and refuses another's", async () => {
    const mine = await doneRepair(dana)
    const theirs = await doneRepair(andrea)
    const a = await callApi(office(), invoicesSend, { jobId: mine.jobId })
    const b = await callApi(office(), invoicesSend, { jobId: theirs.jobId })
    const list = await callApi(me(dana), invoicesList, {})
    expect(list.data.map((i) => i.id)).toContain(a.id)
    expect(list.data.map((i) => i.id)).not.toContain(b.id)
    expect(list.data.every((i) => i.customerId === dana)).toBe(true)
    expect(list.data.find((i) => i.id === a.id)!.payUrl).toMatch(/^https:\/\/site\.test\/pay\//)
    await expect(callApi(me(dana), invoicesList, { customerId: andrea })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(me(dana), invoicesGet, { id: b.id })).rejects.toMatchObject({ code: "forbidden" })
    expect(await callApi(me(dana), invoicesGet, { id: a.id })).toMatchObject({ id: a.id })
  })
})

describe("payments.receipt", () => {
  it("shows the invoice's own lines and tax for the payment that settled it", async () => {
    const v = await doneRepair(dana, 145)
    const invoice = await callApi(office(), invoicesSend, { jobId: v.jobId })
    await db.update(s.invoice).set({ tax: 12 }).where(eq(s.invoice.id, invoice.id))
    const pay = await callApi(office(), paymentsRecord, { jobId: v.jobId, amount: 145, method: "cash" })
    await db.update(s.invoice).set({ paymentId: pay.id, paidOn: "2027-05-07" }).where(eq(s.invoice.id, invoice.id))
    const receipt = await callApi(me(dana), paymentsReceipt, { id: pay.id })
    expect(receipt.lines).toEqual([{ name: "Sprinkler repair", quantity: 1, unitPrice: 145 }, { name: "Tax", quantity: 1, unitPrice: 12 }])
  })

  it("builds a printable receipt from a check payment, for its own customer only", async () => {
    const v = await doneRepair(dana, 80)
    const pay = await callApi(office(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 80, method: "check", reference: "1043" })
    const receipt = await callApi(me(dana), paymentsReceipt, { id: pay.id })
    expect(receipt).toMatchObject({ id: pay.id, amount: 80, method: "check", reference: "1043", jobName: "Sprinkler repair", lines: [{ name: "Sprinkler repair", quantity: 1, unitPrice: 80 }], receiptUrl: null })
    expect(receipt.business.phone).toBe("(970) 692-7270")
    await expect(callApi(me(andrea), paymentsReceipt, { id: pay.id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(me(dana), paymentsReceipt, { id: "nope" })).rejects.toMatchObject({ code: "not_found" })
  })
})

describe("customers.me, updateSelf, properties.updateSelf, startCardUpdate", () => {
  it("shows the customer, their yard and whether they ever held a pass", async () => {
    expect(await callApi(me(dana), customersMe, {})).toMatchObject({ id: dana, email: "dana@example.com", hasHeldPass: false })
    const mine = await callApi(me(andrea), customersMe, {})
    expect(mine.hasHeldPass).toBe(true)
    expect(JSON.stringify(mine)).not.toContain("notes")
    await expect(callApi(ctxFor(db, readKey), customersMe, {})).rejects.toMatchObject({ code: "forbidden" })
  })

  it("changes the customer's own name and mobile, never the email, and records who did it", async () => {
    const out = await callApi(me(dana), customersUpdateSelf, { firstName: "danielle", phone: "(970) 555-0188" })
    expect(out).toMatchObject({ firstName: "Danielle", phone: "+19705550188", email: "dana@example.com" })
    await expect(callApi(me(dana), customersUpdateSelf, { email: "x@y.com" } as never)).resolves.toMatchObject({ email: "dana@example.com" })
    expect((await eventsOf(db, { kind: "customer.edited", customerId: dana })).filter((e) => e.who === "customer")).toHaveLength(1)
  })

  it("changes the yard facts of their own property and refuses another customer's", async () => {
    const [prop] = await db.select().from(s.property).where(eq(s.property.customerId, dana))
    const [other] = await db.select().from(s.property).where(eq(s.property.customerId, andrea))
    const out = await callApi(me(dana), propertiesUpdateSelf, { id: prop!.id, gateCode: "4471", mustBeHome: true, accessNote: "Side gate" })
    expect(out.properties.find((p) => p.id === prop!.id)).toMatchObject({ gateCode: "4471", mustBeHome: true, accessNote: "Side gate" })
    await expect(callApi(me(dana), propertiesUpdateSelf, { id: other!.id, gateCode: "0000" })).rejects.toMatchObject({ code: "not_found" })
    expect((await db.select().from(s.property).where(eq(s.property.id, other!.id)))[0]!.gateCode).not.toBe("0000")
  })

  it("opens Stripe's card page for the customer, who needs no pass, and stores the card it saves on that customer", async () => {
    const out = await callApi(me(dana), customersStartCardUpdate, {})
    expect(out.url).toMatch(/^https:\/\//)
    const { stripe, calls } = stubStripe({ sessions: { cs_acct: completeSession("cs_acct", { purpose: "card-update", customerId: dana }, { pm: "pm_acct", last4: "4242", expYear: 2031, expMonth: 1 }) } })
    expect(await applyCardUpdate(db, stripe, "cs_acct", new Date("2027-05-07T20:00:00Z"))).toBe("applied")
    expect(await applyCardUpdate(db, stripe, "cs_acct", new Date("2027-05-07T20:00:00Z"))).toBe("already-applied")
    expect(calls.customersUpdate).toHaveBeenCalledTimes(1)
    expect((await db.select().from(s.customer).where(eq(s.customer.id, dana)))[0]).toMatchObject({ stripePaymentMethodId: "pm_acct", cardLast4: "4242", cardExpires: "2031-01" })
    expect((await callApi(me(dana), customersMe, {})).card).toMatchObject({ last4: "4242", expires: "2031-01" })
    await expect(callApi(ctxFor(db, writeKey), customersStartCardUpdate, {})).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("visits.areaDays and visits.pick for a one-off job and the 24-hour cut-off", () => {
  it("lets a customer move a booked turn-on on a one-off job until 24 hours before its day, then refuses with the phone number", async () => {
    const v = await callApi(office("2027-04-20T15:00:00Z"), visitsCreate, { customerId: dana, kind: "turn-on", scheduledOn: "2027-05-12", price: 145, confirm: true })
    const days = (await callApi(me(dana, "2027-04-20T15:00:00Z"), visitsAreaDays, { id: v.id })).days
    expect(days.length).toBeGreaterThan(0)
    const moved = await callApi(me(dana, "2027-04-20T15:00:00Z"), visitsPick, { id: v.id, day: days[0]! })
    expect(moved).toMatchObject({ status: "scheduled", scheduledOn: days[0] })
    // the boundary minute: the last minute before the cut-off still works, the cut-off instant itself does not
    const on = days[0]!
    const cutoff = cutoffAt({ scheduledOn: on })
    const before = new Date(cutoff.getTime() - 60_000).toISOString()
    const after = cutoff.toISOString()
    await expect(callApi(me(dana, before), visitsAreaDays, { id: v.id })).resolves.toHaveProperty("days")
    await expect(callApi(me(dana, after), visitsAreaDays, { id: v.id })).rejects.toMatchObject({ code: "unprocessable", message: expect.stringContaining("(970) 692-7270") })
    await expect(callApi(me(dana, after), visitsPick, { id: v.id, day: days[1] ?? days[0]! })).rejects.toMatchObject({ code: "unprocessable" })
    // the office is not held to the cut-off
    await expect(callApi(ctxFor(db, writeKey, after), visitsAreaDays, { id: v.id })).resolves.toHaveProperty("days")
  })

  it("offers `count` days (three by default, up to five), never the day the visit is on, and accepts any of them", async () => {
    const v = await callApi(office("2027-04-20T15:00:00Z"), visitsCreate, { customerId: dana, kind: "turn-on", scheduledOn: "2027-05-12", price: 145, confirm: true })
    const three = (await callApi(me(dana, "2027-04-20T15:00:00Z"), visitsAreaDays, { id: v.id })).days
    const five = (await callApi(me(dana, "2027-04-20T15:00:00Z"), visitsAreaDays, { id: v.id, count: 5 })).days
    expect(three.length).toBeLessThanOrEqual(3)
    expect(five.length).toBeGreaterThan(3)
    expect(five.length).toBeLessThanOrEqual(5)
    expect(five).toEqual([...five].sort())
    expect(five).not.toContain("2027-05-12")
    await expect(callApi(me(dana, "2027-04-20T15:00:00Z"), visitsPick, { id: v.id, day: five[4]! })).resolves.toMatchObject({ scheduledOn: five[4] })
    await expect(callApi(me(dana, "2027-04-20T15:00:00Z"), visitsAreaDays, { id: v.id, count: 6 })).rejects.toMatchObject({ code: "invalid" })
  })

  it("never offers today: the earliest day on offer is tomorrow (settled), and a visit moved there is then inside the 24-hour rule", async () => {
    const v = await callApi(office("2027-05-03T15:00:00Z"), visitsCreate, { customerId: dana, kind: "turn-on", scheduledOn: "2027-05-25", price: 145, confirm: true })
    const { days } = await callApi(me(dana, "2027-05-03T15:00:00Z"), visitsAreaDays, { id: v.id, count: 5 })
    expect(days.length).toBeGreaterThan(0)
    for (const d of days) expect(d >= "2027-05-04").toBe(true)
  })

  it("marks the visit with what the customer may do: reschedule and cancel, then Text Ryan inside 24 hours, with the last minute to change it", async () => {
    const v = await callApi(office("2027-04-20T15:00:00Z"), visitsCreate, { customerId: dana, kind: "turn-on", scheduledOn: "2027-05-12", price: 145, confirm: true })
    const early = (await callApi(me(dana, "2027-04-20T15:00:00Z"), jobsGet, { id: v.jobId })).visits[0]!
    expect(early).toMatchObject({ reschedule: "yes", cancel: "yes", cancelsBy: "Monday, May 10, 11:59 pm" })
    const late = (await callApi(me(dana, "2027-05-11T15:00:00Z"), jobsGet, { id: v.jobId })).visits[0]!
    expect(late).toMatchObject({ reschedule: "text", cancel: "text" })
  })

  // every service booked online, not only the three with a season (the owner's sprinkler repair, booked online and 8 days out, had no Reschedule)
  it.each(["repair", "rachio-install-8", "turn-on-8"])("lets the customer move a booked %s to a day and an exact time the offer rule has", async (serviceKey) => {
    const at = "2027-04-20T15:00:00Z"
    const v = await callApi(office(at), visitsCreate, { customerId: dana, serviceKey, scheduledOn: "2027-05-12", startTime: "10:00", price: 145, confirm: true })
    const read = async () => (await callApi(me(dana, at), jobsGet, { id: v.jobId })).visits[0]!
    expect(await read()).toMatchObject({ reschedule: "yes", cancel: "yes", window: "10:00 am" })
    const { offers } = await callApi(me(dana, at), visitsAreaDays, { id: v.id, count: 5 })
    const offer = offers.at(-1)!
    const { start } = offer.slots[1]!
    await expect(callApi(me(dana, at), visitsPick, { id: v.id, day: offer.day, start })).resolves.toMatchObject({ status: "scheduled", scheduledOn: offer.day, startTime: start })
    expect(await read()).toMatchObject({ scheduledOn: offer.day, window: timePhrase(start) })
    // the move's event says what was recommended among the days offered, and whether this was it
    const best = offers.flatMap((o) => o.slots.filter((x) => "recommended" in x && x.recommended).map((x) => ({ day: o.day, start: x.start })))[0]!
    const moves = await db.select().from(s.event).where(and(eq(s.event.visitId, v.id), eq(s.event.kind, "visit.moved")))
    expect(moves[0]!.detail).toMatchObject({ recommended: best, tookRecommended: best.day === offer.day && best.start === start })
    expect((await db.select().from(s.visit).where(eq(s.visit.id, v.id)))[0]).toMatchObject({ startChosenBy: "customer" })
  })

  it("keeps a quoted, an inactive and a not-booked-online service with the office: the button and the API say the same, cancel stays, and the office may still ask for days", async () => {
    const at = "2027-04-20T15:00:00Z"
    const expectByText = async (v: { id: string; jobId: string }) => {
      expect((await callApi(me(dana, at), jobsGet, { id: v.jobId })).visits[0]!).toMatchObject({ reschedule: "text", cancel: "yes" })
      const refusal = { code: "unprocessable", message: "To pick another day, text Ryan." }
      await expect(callApi(me(dana, at), visitsAreaDays, { id: v.id })).rejects.toMatchObject(refusal)
      await expect(callApi(me(dana, at), visitsPick, { id: v.id, day: "2027-05-14", start: "10:00" })).rejects.toMatchObject(refusal)
      await expect(callApi(office(at), visitsAreaDays, { id: v.id })).resolves.toHaveProperty("days")
    }
    // the larger repair shares its kind with the sprinkler repair a customer books: the line's own service decides
    for (const serviceKey of ["install", "repair-large", "consult"]) await expectByText(await callApi(office(at), visitsCreate, { customerId: dana, serviceKey, scheduledOn: "2027-05-12", price: 145, confirm: true }))
    const repair = await callApi(office(at), visitsCreate, { customerId: dana, serviceKey: "repair", scheduledOn: "2027-05-12", price: 145, confirm: true })
    await db.update(s.service).set({ active: false }).where(eq(s.service.key, "repair"))
    try {
      await expectByText(repair)
    } finally {
      await db.update(s.service).set({ active: true }).where(eq(s.service.key, "repair"))
    }
    expect((await callApi(me(dana, at), jobsGet, { id: repair.jobId })).visits[0]!).toMatchObject({ reschedule: "yes" })
  })
})

describe("a time somebody chose is shown at once; a stacked estimate waits for the day-before message", () => {
  it("shows the exact time the office gave a one-off at once, and the person only once the day-before row exists", async () => {
    const v = await callApi(office("2027-04-20T15:00:00Z"), visitsCreate, { customerId: dana, kind: "turn-on", scheduledOn: "2027-05-18", startTime: "08:00", price: 145, confirm: true })
    const read = async () => (await callApi(me(dana, "2027-04-20T15:00:00Z"), jobsGet, { id: v.jobId })).visits[0]!
    await db.update(s.visit).set({ personId: "person_truck-1" }).where(eq(s.visit.id, v.id))
    // chosen: the time is a promise from the moment it is booked; who is coming still goes with the day-before text
    expect(await read()).toMatchObject({ windowTold: false, window: "8:00 am", personFirstName: null })
    const [row] = await db.select().from(s.visit).where(eq(s.visit.id, v.id))
    await db.insert(s.messageLog).values({ organizationId: row!.organizationId, customerId: dana, visitId: v.id, channel: "sms", kind: "day-before", key: `${v.id}-2027-05-18`, to: "970-555-0142", body: "x", status: "queued" })
    expect(await read()).toMatchObject({ windowTold: true, window: "8:00 am", personFirstName: "Ryan" })
    // a row for another day is not this day's: a moved visit reads as not told again, and its time was cleared by the move, so it has none
    await db.update(s.visit).set({ scheduledOn: "2027-05-19", startTime: null }).where(eq(s.visit.id, v.id))
    expect(await read()).toMatchObject({ windowTold: false, window: null })
  })

  it("hides a Season Pass visit's stacked start until the day-before row exists, shows a time its placement event recorded, and hides it again once the stack overwrites it", async () => {
    const v = await callApi(office("2027-04-20T15:00:00Z"), visitsCreate, { customerId: dana, kind: "turn-on", scheduledOn: "2027-05-18", price: 145, confirm: true })
    const read = async () => (await callApi(me(dana, "2027-04-20T15:00:00Z"), jobsGet, { id: v.jobId })).visits[0]!
    // make the job a Season Pass job for the rule (its visits' times are stacked by `orderDay`)
    await db.update(s.job).set({ season: 2027, passNumber: "TH-2027-9901" }).where(eq(s.job.id, v.jobId))
    await db.update(s.visit).set({ startTime: "08:00" }).where(eq(s.visit.id, v.id))
    expect(await read()).toMatchObject({ windowTold: false, window: null })
    expect(JSON.stringify(await read())).not.toContain("08:00")
    // the office placed it at 10:00: the newest placement event records the time, and the stored time still equals it
    // a later minute than the create: the newest placement event is picked by time, and two events at the same instant fall back to a random id
    await callApi(office("2027-04-20T15:05:00Z"), visitsMove, { id: v.id, personId: "person_truck-1", scheduledOn: "2027-05-18", startTime: "10:00", confirm: true })
    expect(await read()).toMatchObject({ windowTold: false, window: "10:00 am" })
    // the office's move stored the fact, so ordering the day cannot restack it; a stack (the app's own estimate, as `orderDay` writes it) carries no fact and is hidden again
    await db.update(s.visit).set({ startTime: "09:00", startChosenBy: null, startChosenAt: null }).where(eq(s.visit.id, v.id))
    expect(await read()).toMatchObject({ window: null })
  })
})

describe("a customer clearing their mobile", () => {
  it("removes it, and a day message then goes by email", async () => {
    await db.update(s.customer).set({ phone: "+19705550142", email: "dana.test@example.com", contactBy: "text" }).where(eq(s.customer.id, dana))
    const after = await callApi(me(dana), customersUpdateSelf, { phone: null })
    expect(after.phone).toBeNull()
    const [row] = await db.select().from(s.customer).where(eq(s.customer.id, dana))
    expect(row!.phone).toBeNull()
    expect(await messageChannel(db, row!, "date-set")).toBe("email")
  })
})
