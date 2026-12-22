// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const load = vi.hoisted(() => vi.fn())
vi.mock("@/lib/catalogue/load", () => ({ loadCatalogue: load }))

import { renderEmail } from "@/emails/render"
import { tipsEmail } from "@/emails/prototypes"
import { bookLink, offerLink } from "@/lib/booking-links"
import { SERVICE_LIST } from "@/lib/services"
import { emailBookPath, loadAccountBookLinks } from "./book-links"

const origin = "https://site.test"
const person = { origin, firstName: "Andrea", accountUrl: `${origin}/account`, signInUrl: `${origin}/account/sign-in` }
const canceled = () => renderEmail("cancelled", { ...person, season: 2027 }, undefined, undefined, emailBookPath())!
const on = () => { vi.stubEnv("APP_BOOKING_FORM", "on"); vi.stubEnv("APP_BOOKING_LINKS", "on") }

afterEach(() => { vi.unstubAllEnvs(); load.mockReset() })

describe("the account's booking links", () => {
  it("off: today's, and no catalogue is read; the links switch alone (the form off) is still off", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "")
    vi.stubEnv("APP_BOOKING_LINKS", "on")
    const links = await loadAccountBookLinks("org")
    expect([bookLink(links), offerLink(links, "repair")]).toEqual(["/book", "/book?service=repair"])
    expect(load).not.toHaveBeenCalled()
  })
  it("on: read per request from this organization's services, or from the rows the page already has", async () => {
    on()
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "")
    load.mockResolvedValue([...SERVICE_LIST])
    const links = await loadAccountBookLinks("org")
    expect(load).toHaveBeenCalledWith("org")
    expect([bookLink(links), offerLink(links, "repair"), offerLink(links, "season-pass")]).toEqual(["/booking", "/booking?service=repair", "/book?service=season-pass"])
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_test_x")
    expect(offerLink(await loadAccountBookLinks("org", SERVICE_LIST), "season-pass")).toBe("/booking?service=season-pass")
    expect(load).toHaveBeenCalledTimes(1)
  })
})

describe("Book Online in an email", () => {
  it("off: exactly today's address, in the HTML and the plain text", () => {
    vi.stubEnv("APP_BOOKING_LINKS", "")
    expect(canceled().html).toContain(`href="${origin}/book"`)
    expect(canceled().text).toMatch(/https:\/\/site\.test\/book(?!ing)/)
    expect(canceled()).toEqual(renderEmail("cancelled", { ...person, season: 2027 }))
  })
  it("on: the booking form, for every email sent after the switch", () => {
    on()
    expect(canceled().html).toContain(`href="${origin}/booking"`)
    expect(canceled().html).not.toContain(`href="${origin}/book"`)
    expect(canceled().text).toContain(`${origin}/booking`)
  })
  it("the tips prototype follows the same path", () => {
    const tips = { origin, firstName: "Andrea", accountUrl: `${origin}/account`, unsubscribeUrl: `${origin}/unsubscribe?token=x` }
    expect(tipsEmail(tips).html).toContain(`href="${origin}/book"`)
    expect(tipsEmail({ ...tips, bookPath: "/booking" }).html).toContain(`href="${origin}/booking"`)
  })
})
