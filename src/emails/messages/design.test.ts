import { describe, expect, it } from "vitest"
import { BUSINESS } from "../format"
import { COLOURS, contrast } from "./design-rules"
import { MESSAGES } from "./catalog"
import { voiceProblems } from "./voice"

// The live layout and every message on it: the structure each email must have, and the voice rules on every email and every text (including the prototypes).

const PASS = new Set(["purchase-confirmation", "cancelled", "not-closed-crew", "admin-alert"])
const withEmail = MESSAGES.filter((m) => m.email)

describe.each(withEmail)("the email of $name", (m) => {
  const email = m.email!()!
  const body = email.html.replace(/<style>[\s\S]*?<\/style>/, "")

  it("has the structure: one h1, one primary button or none, lang, both colour schemes, the footer and a plain-text twin", () => {
    expect((email.html.match(/<h1/g) ?? []).length).toBe(1)
    expect((email.html.match(/class="cta"/g) ?? []).length).toBeLessThanOrEqual(1)
    expect(email.html).toContain('<html lang="en">')
    expect(email.html).toContain('<meta name="color-scheme" content="light dark">')
    expect(email.html).toContain("prefers-color-scheme:dark")
    expect(email.html).toContain(BUSINESS.address)
    expect(email.html).toContain(BUSINESS.phone)
    expect(email.html).toMatch(/<img src="[^"]+logo-horizontal-trim\.png" alt="Trailhead Lawn &amp; Irrigation"/)
    expect(email.text).toContain(BUSINESS.address)
    expect(email.text.split("\n").length).toBeGreaterThan(8)
  })

  it("uses only the five sizes", () => {
    const sizes = new Set([...body.matchAll(/font-size:(\d+)px/g)].map((x) => Number(x[1])).filter((n) => n > 1))
    for (const n of sizes) expect([32, 28, 18, 16, 14]).toContain(n)
  })

  it("keeps money in tabular figures when it shows any", () => {
    if (body.includes('class="sum"') && /\$\d/.test(body)) expect(body).toContain("tabular-nums")
  })

  it("follows the voice rules", () => {
    expect(voiceProblems({ channel: "email", words: `${email.subject}\n${email.text}`, mayNamePass: PASS.has(m.kind), mayNameRequest: m.mayNameRequest })).toEqual([])
  })
})

describe.each(MESSAGES.filter((m) => m.text))("the text of $name", (m) => {
  it("follows the voice rules, and ends with the STOP line only when it is the first text", () => {
    const first = m.text!(true)
    const later = m.text!(false)
    expect(voiceProblems({ channel: "text", words: later, mayNameRequest: m.mayNameRequest, toStaff: m.klass === "to the crew" })).toEqual([])
    expect(voiceProblems({ channel: "text", words: first, mayNameRequest: m.mayNameRequest, toStaff: m.klass === "to the crew" })).toEqual([])
    expect(later.includes("Reply STOP to opt out.")).toBe(false)
    if (m.klass !== "to the crew") expect(first.endsWith("Reply STOP to opt out.")).toBe(true)
    else expect(first.includes("Reply STOP")).toBe(false)
  })
})

describe("the colours of the layout", () => {
  it("pass the contrast each pair needs (4.5:1 for text)", () => {
    for (const c of COLOURS) if (c.on && c.need) expect(contrast(c.value, c.on.value), `${c.role}`).toBeGreaterThanOrEqual(c.need)
  })
})
