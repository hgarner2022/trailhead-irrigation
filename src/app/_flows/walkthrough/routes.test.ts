import { describe, expect, it } from "vitest"
import { classifyHref, GROUPS, STEPS, stepOf } from "./routes"
import { defaultSituation, SITUATIONS } from "./situations"

describe("classifyHref", () => {
  it("opens the account's own pages", () => {
    expect(classifyHref("/account")).toEqual({ where: "account", href: "/account" })
    expect(classifyHref("/account/visits/v1?t=abc")).toEqual({ where: "account", href: "/account/visits/v1?t=abc" })
    expect(classifyHref("/account/receipts/pay_9")).toEqual({ where: "account", href: "/account/receipts/pay_9" })
    expect(classifyHref("/pay/inv_1?token=x")).toEqual({ where: "account", href: "/pay/inv_1?token=x" })
  })
  it("reads the links a text carries, absolute", () => {
    expect(classifyHref("https://www.trailheadirrigation.com/account/visits/v1?t=abc")).toEqual({ where: "account", href: "/account/visits/v1?t=abc" })
  })
  it("sends the rest to their screens", () => {
    expect(classifyHref("/booking")).toEqual({ where: "book" })
    expect(classifyHref("/book")).toEqual({ where: "book" })
    expect(classifyHref("/account/pass")).toEqual({ where: "pass" })
    // a renewal link from before the offer was retired (Dec 16 2026) opens the ordinary Season Pass entry
    expect(classifyHref("/season-pass/checkout?renew=p1")).toEqual({ where: "buypass" })
    expect(classifyHref("/season-pass/checkout?zones=10")).toEqual({ where: "buypass", zones: 10 })
    expect(classifyHref("/season-pass/checkout")).toEqual({ where: "buypass" })
    // the three screens that were stand-ins render as the live screens now; only Contact and an unknown account page are still labelled placeholders
    expect(classifyHref("/account/sign-in")).toEqual({ where: "sign-in" })
    expect(classifyHref("/account/sign-in/sent?email=a@b.co")).toEqual({ where: "sign-in" })
    expect(classifyHref("https://www.trailheadirrigation.com/account/pass/card-updated")).toEqual({ where: "card-updated" })
    expect(classifyHref("/season-pass")).toEqual({ where: "season-pass-page" })
    expect(classifyHref("/season-pass/")).toEqual({ where: "season-pass-page" })
    expect(classifyHref("/contact")).toMatchObject({ where: "placeholder", title: "Contact" })
    expect(classifyHref("/account/somewhere-else")).toMatchObject({ where: "placeholder" })
    expect(classifyHref("/quote/Q-2026-0007")).toEqual({ where: "quote" })
    expect(classifyHref("https://www.trailheadirrigation.com/quote/Q-2026-0007")).toEqual({ where: "quote" })
  })
  it("leaves the prototype for the rest", () => {
    for (const href of ["tel:+19706927270", "mailto:ryan@example.com", "https://dashboard.stripe.com/x", "/api/visits/v1/calendar.ics", ""]) expect(classifyHref(href)).toEqual({ where: "outside" })
  })
})

describe("stepOf", () => {
  it("places each screen on the strip", () => {
    expect(stepOf("book")).toBe("book")
    expect(stepOf("account", "home")).toBe("account")
    expect(stepOf("account", "visit")).toBe("visits")
    expect(stepOf("account", "visits")).toBe("list")
    expect(stepOf("account", "receipt")).toBe("pay")
    expect(stepOf("account", "details")).toBe("details")
    expect(stepOf("invoice")).toBe("pay")
    expect(stepOf("receipts")).toBe("receipts")
    expect(stepOf("quote")).toBe("quote")
    expect(stepOf("placeholder")).toBeNull()
    expect(stepOf("sign-in")).toBe("signin")
    for (const w of ["empty", "again", "buypass", "oldlink"] as const) expect(stepOf(w)).toBe(w)
    for (const w of ["card-updated", "season-pass-page"] as const) expect(stepOf(w)).toBeNull()
  })
})

describe("the one walk", () => {
  it("is one customer's life in order, under short headings", () => {
    expect(STEPS.map((s) => s.key)).toEqual(["signin", "empty", "book", "again", "texts", "account", "list", "visits", "pay", "receipts", "buypass", "pass", "details", "quote", "oldlink"])
    expect(GROUPS).toEqual(["Start", "Book", "Account", "Pay", "Season Pass", "More"])
    // every step sits in a heading, and the headings keep the steps together in order
    expect(STEPS.every((s) => GROUPS.includes(s.group))).toBe(true)
    expect(STEPS.map((s) => GROUPS.indexOf(s.group))).toEqual([...STEPS.map((s) => GROUPS.indexOf(s.group))].sort((a, b) => a - b))
  })
  it("offers situations only for steps that exist, the usual one first", () => {
    const keys = STEPS.map((s) => s.key) as string[]
    for (const [step, set] of Object.entries(SITUATIONS)) {
      expect(keys).toContain(step)
      expect(set!.options.length).toBeGreaterThan(1)
      expect(defaultSituation(step as (typeof STEPS)[number]["key"])).toBe(set!.options[0]!.key)
    }
  })
})
