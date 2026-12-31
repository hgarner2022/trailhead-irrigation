import { afterEach, describe, expect, it, vi } from "vitest"
import CheckoutPage from "./page"

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`)
  },
}))
const links = vi.hoisted(() => ({ current: { on: false, bookable: [] as string[], quotable: [] as string[] } }))
vi.mock("@/lib/site/book-links", async (original) => ({ ...(await original<typeof import("@/lib/site/book-links")>()), loadBookLinks: async () => links.current }))

const open = (params: Record<string, string>) => CheckoutPage({ searchParams: Promise.resolve(params) })

afterEach(() => vi.unstubAllEnvs())

describe("the old Season Pass checkout's address", () => {
  it("goes to the booking form's Season Pass with the zones while the form sells it, a renewal link included", async () => {
    links.current = { on: true, bookable: ["season-pass"], quotable: [] }
    await expect(open({ zones: "8" })).rejects.toThrow("redirect:/booking?service=season-pass&zones=8")
    await expect(open({ renew: "p1" })).rejects.toThrow(/redirect:\/booking\?service=season-pass$/)
    await expect(open({ zones: "999" })).rejects.toThrow(/redirect:\/booking\?service=season-pass$/)
  })
  it("goes to /contact otherwise, even with the old setting still on", async () => {
    links.current = { on: false, bookable: [], quotable: [] }
    vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
    await expect(open({ zones: "8" })).rejects.toThrow(/redirect:\/contact$/)
  })
})
