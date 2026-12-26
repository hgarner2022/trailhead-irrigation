// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { contactAllowList, contactNobody, ContactBlockedError, CONTACT_NOBODY_REASON, mayContact, stripeMoneyBlocked } from "./contact-nobody"
import { makeSendVerificationRequest } from "@/lib/auth/send"
import { sendMessageRow, sendStaffMessage, defaultDeps } from "@/lib/messaging/send"
import { sendTextNow } from "@/lib/messaging/twilio"
import { FROM, fromLine, sendContactFormEmail, sendEmailLogged } from "@/lib/messaging/resend"
import { guardStripe, stripeMoneyBlockedNow } from "@/lib/stripe/client"

const resendSend = vi.hoisted(() => vi.fn(async () => ({ data: { id: "re_1" }, error: null })))
vi.mock("resend", () => ({ Resend: class { emails = { send: resendSend } } }))

const fetchMock = vi.fn(async () => new Response(JSON.stringify({ sid: "SM1" }), { status: 201 }))

function practice(allow = "owner@example.com, (303) 555-0100") {
  vi.stubEnv("CONTACT_NOBODY", "on")
  vi.stubEnv("CONTACT_ALLOW", allow)
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  fetchMock.mockClear()
  resendSend.mockClear()
})

describe("the switch and the allow list", () => {
  it("is off when unset, empty or anything but on, 1, true", () => {
    expect(contactNobody()).toBe(false)
    for (const v of ["", "off", "0", "no"]) { vi.stubEnv("CONTACT_NOBODY", v); expect(contactNobody()).toBe(false) }
    for (const v of ["on", "1", "TRUE"]) { vi.stubEnv("CONTACT_NOBODY", v); expect(contactNobody()).toBe(true) }
  })

  it("normalises emails and phones the way the app stores them", () => {
    practice(" Owner@Example.com , (303) 555-0100, +1 720 555 0101, junk")
    expect([...contactAllowList()].sort()).toEqual(["+13035550100", "+17205550101", "owner@example.com"])
    expect(mayContact("OWNER@example.com")).toBe(true)
    expect(mayContact("3035550100")).toBe(true)
    expect(mayContact("customer@example.com")).toBe(false)
    expect(mayContact("+13035550999")).toBe(false)
  })

  it("allows everyone while off", () => {
    expect(mayContact("anyone@example.com")).toBe(true)
  })

  it("lets Stripe move money only with a test key while on", () => {
    expect(stripeMoneyBlocked("sk_live_x")).toBe(false)
    practice()
    expect(stripeMoneyBlocked("sk_live_x")).toBe(true)
    expect(stripeMoneyBlocked(undefined)).toBe(true)
    expect(stripeMoneyBlocked("sk_test_x")).toBe(false)
  })
})

describe("the Twilio sender", () => {
  const send = (to: string) => sendTextNow({ to, body: "hi" })
  const env = () => { vi.stubEnv("TWILIO_ACCOUNT_SID", "AC1"); vi.stubEnv("TWILIO_AUTH_TOKEN", "t"); vi.stubEnv("TWILIO_FROM", "+13035550000"); vi.stubGlobal("fetch", fetchMock) }

  it("never reaches Twilio for someone off the list, and reaches it for someone on it", async () => {
    env(); practice()
    await expect(send("+13035550999")).rejects.toBeInstanceOf(ContactBlockedError)
    expect(fetchMock).not.toHaveBeenCalled()
    await expect(send("+13035550100")).resolves.toEqual({ id: "SM1" })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("is untouched while the switch is off", async () => {
    env()
    await expect(send("+13035550999")).resolves.toEqual({ id: "SM1" })
  })
})

describe("the Resend senders", () => {
  const mail = (to: string) => ({ to, subject: "s", text: "t" })

  it("never reaches Resend for someone off the list", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_x"); practice()
    await expect(sendEmailLogged(mail("customer@example.com"))).rejects.toBeInstanceOf(ContactBlockedError)
    expect(resendSend).not.toHaveBeenCalled()
    await expect(sendEmailLogged(mail("Owner@example.com"))).resolves.toEqual({ id: "re_1" })
    expect(resendSend).toHaveBeenCalledTimes(1)
  })

  it("sends every email from the business's full name, quoted so the ampersand is legal, at the one address", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_x")
    // the seed's company name when the caller hands none (a staff note, the sign-in link)
    await sendEmailLogged(mail("customer@example.com"))
    expect((resendSend.mock.calls[0] as unknown[])[0]).toMatchObject({ from: '"Trailhead Lawn & Irrigation" <contact@trailheadirrigation.com>', to: "customer@example.com" })
    expect(FROM).toBe('"Trailhead Lawn & Irrigation" <contact@trailheadirrigation.com>')
    // the name saved in Settings, Company settings, as `sendMessageRow` hands it; never sent on to Resend as a field of its own
    await sendEmailLogged({ ...mail("customer@example.com"), fromName: "Front Range Lawn, LLC", headers: { "List-Unsubscribe": "<https://x.test/u>" } })
    expect((resendSend.mock.calls[1] as unknown[])[0]).toEqual({ from: '"Front Range Lawn, LLC" <contact@trailheadirrigation.com>', to: "customer@example.com", subject: "s", text: "t", headers: { "List-Unsubscribe": "<https://x.test/u>" } })
    // nothing in a saved name can break out of the display name or add a header
    expect(fromLine('Evil" <x@y.z>\r\nBcc: a@b.c')).toBe('"Evil x@y.z Bcc: a@b.c" <contact@trailheadirrigation.com>')
    expect(fromLine("  ")).toBe(FROM)
    expect(fromLine(null)).toBe(FROM)
  })

  it("covers the contact form's email to the office (nothing sent, no error)", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_x"); practice()
    const form = { from: "A <a@example.com>", to: "ryan@trailheadirrigation.com", subject: "s", text: "t", replyTo: "c@example.com" }
    await expect(sendContactFormEmail(form)).resolves.toEqual({ error: null })
    expect(resendSend).not.toHaveBeenCalled()
    vi.unstubAllEnvs(); vi.stubEnv("RESEND_API_KEY", "re_x")
    await sendContactFormEmail(form)
    expect(resendSend).toHaveBeenCalledTimes(1)
  })

  it("answers a blocked sign-in link as if it were sent", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_x"); practice()
    await expect(makeSendVerificationRequest()({ identifier: "customer@example.com", url: "https://www.trailheadirrigation.com/api/auth/callback/resend?token=abc" })).resolves.toBeUndefined()
    expect(resendSend).not.toHaveBeenCalled()
  })
})

describe("the Stripe wrapper", () => {
  const stub = () => ({
    paymentIntents: { create: vi.fn(async () => ({ id: "pi" })), retrieve: vi.fn(async () => ({ id: "pi" })) },
    refunds: { create: vi.fn(async () => ({ id: "re" })) },
    checkout: { sessions: { create: vi.fn(async () => ({ id: "cs" })), retrieve: vi.fn(async () => ({ id: "cs" })) } },
    webhooks: { constructEvent: vi.fn(() => ({ id: "evt" })) },
  })

  it("blocks money calls with a live key while on, and only those", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_x"); practice()
    const raw = stub()
    const stripe = guardStripe(raw as never) as unknown as ReturnType<typeof stub>
    expect(() => stripe.paymentIntents.create()).toThrow(CONTACT_NOBODY_REASON)
    expect(() => stripe.refunds.create()).toThrow(ContactBlockedError)
    expect(() => stripe.checkout.sessions.create()).toThrow(ContactBlockedError)
    expect(raw.paymentIntents.create).not.toHaveBeenCalled()
    expect(raw.refunds.create).not.toHaveBeenCalled()
    expect(raw.checkout.sessions.create).not.toHaveBeenCalled()
    await expect(stripe.paymentIntents.retrieve()).resolves.toEqual({ id: "pi" })
    await expect(stripe.checkout.sessions.retrieve()).resolves.toEqual({ id: "cs" })
    expect(stripe.webhooks.constructEvent()).toEqual({ id: "evt" })
  })

  it("lets a test key through while on, and everything through while off", async () => {
    const raw = stub()
    const stripe = guardStripe(raw as never) as unknown as ReturnType<typeof stub>
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_x")
    await stripe.refunds.create()
    practice(); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x")
    expect(stripeMoneyBlockedNow()).toBe(false)
    await stripe.paymentIntents.create()
    expect(raw.refunds.create).toHaveBeenCalledTimes(1)
    expect(raw.paymentIntents.create).toHaveBeenCalledTimes(1)
  })
})

describe("a blocked send is recorded as skipped", () => {
  let db: TestDb
  beforeAll(async () => {
    db = await apiDb()
    await db.update(s.customer).set({ phone: "+13035550142", email: "andrea@example.com" }).where(eq(s.customer.id, "c100"))
  })
  afterAll(() => db.close())

  it("keeps the text as skipped with the reason and queues no email", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC1"); vi.stubEnv("TWILIO_AUTH_TOKEN", "t"); vi.stubEnv("TWILIO_FROM", "+13035550000"); vi.stubGlobal("fetch", fetchMock)
    practice()
    const [r] = await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c100", kind: "date-set", key: "cn1", channel: "sms", to: "+13035550142", body: "Trailhead: hi", status: "queued" } as never).returning()
    expect(await sendMessageRow(db, r!.id, { deps: defaultDeps })).toBe("skipped")
    const [after] = await db.select().from(s.messageLog).where(eq(s.messageLog.id, r!.id))
    expect(after).toMatchObject({ status: "skipped", error: CONTACT_NOBODY_REASON })
    expect(fetchMock).not.toHaveBeenCalled()
    const all = await db.select().from(s.messageLog).where(eq(s.messageLog.key, "cn1~email"))
    expect(all).toHaveLength(0)
  })

  it("skips a staff text quietly", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC1"); vi.stubEnv("TWILIO_AUTH_TOKEN", "t"); vi.stubEnv("TWILIO_FROM", "+13035550000"); vi.stubGlobal("fetch", fetchMock)
    practice()
    await expect(sendStaffMessage({ kind: "", to: "+19705550199", data: {}, channel: "sms", body: "x" }, defaultDeps)).resolves.toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
