import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { FIELD_COLOURS, FIELD_PAIRS, FIELD_SIZES, FIELD_TYPE, contrast } from "./tokens"

// The field tokens may not drift from the web's CSS, and every colour pair must keep its contrast (docs/DESIGN.md, "Field app").
const css = (file: string) => readFileSync(join(process.cwd(), "src/app", file), "utf8")
const tokens = css("tokens.css")
const base = css("base.css")

describe("field tokens", () => {
  it("every colour equals the web's --color token", () => {
    for (const [name, hex] of Object.entries(FIELD_COLOURS)) {
      const m = tokens.match(new RegExp(`--color-${name}:\\s*(#[0-9A-Fa-f]{6})`))
      expect(m?.[1]?.toUpperCase(), name).toBe(hex.toUpperCase())
    }
  })
  it("every type role equals base.css", () => {
    for (const t of FIELD_TYPE) {
      const m = base.match(new RegExp(`${t.css}:\\s*([0-9.]+)rem`))
      expect(Number(m?.[1]) * 16, t.role).toBe(t.size)
    }
  })
  it("every size equals base.css", () => {
    const rem = (v: string) => Number(base.match(new RegExp(`${v}:\\s*([0-9.]+)rem`))?.[1]) * 16
    expect(rem("--field-target")).toBe(FIELD_SIZES.control)
    expect(rem("--field-primary")).toBe(FIELD_SIZES.primary)
    expect(rem("--field-row")).toBe(FIELD_SIZES.row)
    expect(rem("--field-gap")).toBe(FIELD_SIZES.gap)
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
  it("never sets a body or label smaller than 14 points", () => {
    for (const t of FIELD_TYPE) expect(t.size).toBeGreaterThanOrEqual(14)
  })
})
