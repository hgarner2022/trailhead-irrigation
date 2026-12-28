// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SendRefusedError } from "./refused"
import { fetchTextStatus, findSentTexts, sendTextNow, TWILIO_TIMEOUT_MS, TwilioRejectedError } from "./twilio"
import { RESEND_TIMEOUT_MS, sendEmailLogged } from "./resend"

const { send } = vi.hoisted(() => ({ send: vi.fn() }))
vi.mock("resend", () => ({ Resend: class { emails = { send } } }))

beforeEach(() => {
  vi.stubEnv("TWILIO_ACCOUNT_SID", "ACtest")
  vi.stubEnv("TWILIO_AUTH_TOKEN", "tok")
  vi.stubEnv("TWILIO_FROM", "+13035550000")
  vi.stubEnv("RESEND_API_KEY", "re_test")
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.useRealTimers()
  send.mockReset()
})

describe("no call to Twilio waits for ever", () => {
  it("the send, the look-up and the status read each carry a timeout", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout")
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify(url.includes("/Messages/") ? { status: "delivered" } : url.includes("?") ? { messages: [] } : { sid: "SM1" }), { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)
    await sendTextNow({ to: "+13035550142", body: "hi" })
    await findSentTexts({ to: "+13035550142", body: "hi", since: new Date() })
    await fetchTextStatus("SM1")
    expect(fetchMock).toHaveBeenCalledTimes(3)
    for (const [, init] of fetchMock.mock.calls as unknown as [string, RequestInit][]) expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(timeout.mock.calls).toEqual([[TWILIO_TIMEOUT_MS], [TWILIO_TIMEOUT_MS], [TWILIO_TIMEOUT_MS]])
    timeout.mockRestore()
  })

  it("a send that times out is in doubt, not a refusal: the retry looks at Twilio before it sends again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new DOMException("The operation was aborted due to timeout", "TimeoutError") }))
    const error = await sendTextNow({ to: "+13035550142", body: "hi" }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(SendRefusedError)
    expect(error).not.toBeInstanceOf(TwilioRejectedError)
  })
})

describe("an email Resend never answers", () => {
  it("is given up after the timeout as a plain error (in doubt), so the retry with the same key is safe", async () => {
    vi.useFakeTimers()
    send.mockReturnValue(new Promise(() => undefined))
    const sending = sendEmailLogged({ to: "a@example.com", subject: "s", text: "t", idempotencyKey: "message-1" }).catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(RESEND_TIMEOUT_MS)
    const error = await sending
    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(SendRefusedError)
    expect(send).toHaveBeenCalledWith(expect.anything(), { idempotencyKey: "message-1" })
  })

  it("an answer in time is the answer", async () => {
    send.mockResolvedValue({ data: { id: "re_9" }, error: null })
    expect(await sendEmailLogged({ to: "a@example.com", subject: "s", text: "t" })).toEqual({ id: "re_9" })
  })
})
