// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/catalogue/load", () => ({ loadCatalogue: async () => [] }))
const { account } = vi.hoisted(() => ({ account: vi.fn(async (): Promise<unknown> => null) }))
vi.mock("@/lib/booking/server/account", () => ({ loadAccountOnFile: account }))
vi.mock("./BookingClient", () => ({ BookingClient: () => null }))

import BookingPage, { metadata } from "./page"

afterEach(() => vi.unstubAllEnvs())
const root = join(__dirname, "../../../..")

describe("the booking page's door", () => {
  it("is not found while the flag is off, whatever else is set", async () => {
    for (const v of ["", "true", "1", "off"]) {
      vi.stubEnv("APP_BOOKING_FORM", v)
      await expect(BookingPage({ searchParams: Promise.resolve({}) })).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK;404") })
    }
    // the Jobber swap's flag is a different switch
    vi.stubEnv("APP_BOOKING", "on")
    vi.stubEnv("APP_BOOKING_FORM", "")
    await expect(BookingPage({ searchParams: Promise.resolve({}) })).rejects.toBeTruthy()
  })
  it("opens with the flag on, and asks search engines to keep away", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "on")
    await expect(BookingPage({ searchParams: Promise.resolve({ service: "repair", zones: "8" }) })).resolves.toBeTruthy()
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })
  it("hands the form the signed-in customer's own answers, and null for anyone else; with the flag off the account is never read", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "on")
    account.mockResolvedValueOnce({ firstName: "Andrea" })
    expect((await BookingPage({ searchParams: Promise.resolve({}) })).props.account).toEqual({ firstName: "Andrea" })
    expect((await BookingPage({ searchParams: Promise.resolve({}) })).props.account).toBeNull()
    account.mockClear()
    vi.stubEnv("APP_BOOKING_FORM", "")
    await expect(BookingPage({ searchParams: Promise.resolve({}) })).rejects.toBeTruthy()
    expect(account).not.toHaveBeenCalled()
  })
})

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) files(path, out)
    else out.push(path)
  }
  return out
}

describe("nothing on the website leads to the new booking form while APP_BOOKING_LINKS is off", () => {
  const link = /["'`(]\/booking(?:[?#"'`)/]|$)/
  it("no marketing page or shared marketing component links to /booking", () => {
    const marketing = [...files(join(root, "src/app/(site)")), ...files(join(root, "src/components/sections"))]
    const offenders = marketing.filter((f) => /\.(ts|tsx)$/.test(f) && !/\.(test|stories)\./.test(f)).filter((f) => link.test(readFileSync(f, "utf8")))
    expect(offenders).toEqual([])
  })
  it("the navigation's own link helpers for the form are read only by the one booking helper, which uses them only while APP_BOOKING_LINKS is on", () => {
    const users = files(join(root, "src")).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.(test|stories)\./.test(f) && !f.endsWith("src/lib/nav.ts")).filter((f) => /\bBOOKING_PATH\b|\bbookHref\(/.test(readFileSync(f, "utf8")))
    expect(users.map((f) => f.slice(root.length + 1))).toEqual(["src/lib/booking-links.ts"])
  })
  it("the sitemap, llms.txt, robots.txt and pricing.md do not name it", () => {
    for (const f of ["src/app/sitemap.ts", "src/lib/site/published-text.ts", "public/robots.txt"]) expect(readFileSync(join(root, f), "utf8"), f).not.toMatch(/\/booking(?![a-z])/)
  })
})
