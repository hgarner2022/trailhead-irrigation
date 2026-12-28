import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { resolveTheme, themeLayer } from "@/lib/theme-tokens"
import { FIELD_COLOURS, FIELD_PAIRS, FIELD_TYPE, contrast } from "./tokens"

// The field tokens may not drift from the web's CSS, and every colour pair must keep its contrast (docs/DESIGN.md, "Field app").
const css = (file: string) => readFileSync(join(process.cwd(), "src/app", file), "utf8")
// the theme layer of tokens.css as final values (a name that points at another is followed)
const tokens = resolveTheme(themeLayer(css("tokens.css")))

describe("field tokens", () => {
  it("every colour equals the web's token", () => {
    for (const [name, hex] of Object.entries(FIELD_COLOURS)) {
      expect(tokens[name]?.toUpperCase(), name).toBe(hex.toUpperCase())
    }
  })
  it("every type role equals the web's token", () => {
    for (const t of FIELD_TYPE) expect(parseFloat(tokens[t.css.slice(2)]) * 16, t.role).toBe(t.size)
  })
  it("every pair keeps its contrast", () => {
    for (const p of FIELD_PAIRS) expect(contrast(FIELD_COLOURS[p.fg], FIELD_COLOURS[p.bg]), `${p.fg} on ${p.bg}`).toBeGreaterThanOrEqual(p.min)
  })
  it("the status inks keep AA over their own tints (the chip)", () => {
    const mix = (fg: string, bg: string, a: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(fg.slice(i, i + 2), 16) * a + parseInt(bg.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, "0")).join("")
    const c = FIELD_COLOURS
    expect(contrast(c["positive-deep"], mix(c.positive, "#FFFFFF", 0.1))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c["warning-ink"], mix(c.warning, "#FFFFFF", 0.14))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c.destructive, mix(c.destructive, "#FFFFFF", 0.1))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c.navy, mix(c.navy, "#FFFFFF", 0.1))).toBeGreaterThanOrEqual(7)
  })
  it("the field's type is the admin's: every role is a type-admin class, and body and label are never under 14", () => {
    for (const t of FIELD_TYPE) expect(t.cls).toMatch(/^type-admin-/)
    for (const t of FIELD_TYPE.filter((x) => x.role === "body" || x.role === "label")) expect(t.size).toBeGreaterThanOrEqual(14)
  })
})
