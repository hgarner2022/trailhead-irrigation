import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { contrastOf, declarationsOf, mixOf, resolveTheme, themeLayer } from "@/lib/theme-tokens"

// The token layers keep their shape and the theme keeps its contrast floors (docs/plans/2026-12-27-design-tokens-research.md).
const read = (file: string) => readFileSync(join(process.cwd(), "src/app", file), "utf8")
const tokens = read("tokens.css")
const root = themeLayer(tokens)
/** Text or a mark on a surface, with the lowest ratio it may have. 7 is what body and titles hold today; 4.5 is WCAG AA text; 3 is WCAG 1.4.11 for a focus ring. */
const PAIRS: [fg: string, bg: string, min: number, use: string][] = [
  ["foreground", "background", 7, "body on white"],
  ["foreground", "cream", 7, "body on cream"],
  ["foreground", "stone", 7, "body on stone"],
  ["navy", "background", 7, "titles on white"],
  ["navy", "cream", 7, "titles on cream"],
  ["cream", "navy", 7, "text on the dark band and the rail"],
  ["primary-foreground", "primary-dark", 4.5, "the primary button"],
  ["primary-foreground", "primary-deep", 4.5, "the primary button, hovered"],
  ["primary-dark", "background", 4.5, "orange words on white"],
  ["primary-dark", "cream", 4.5, "orange words on cream"],
  ["primary-light", "navy", 4.5, "the hero's second line, on the dark band"],
  ["muted-foreground", "background", 4.5, "labels on white"],
  ["muted-foreground", "cream", 4.5, "labels on cream"],
  ["muted-foreground", "stone", 4.5, "labels on stone"],
  ["sidebar-muted", "sidebar", 4.5, "quiet lines in the rail"],
  ["sidebar-accent-foreground", "sidebar-accent", 4.5, "the lit rail item"],
  ["destructive", "background", 4.5, "error words"],
  ["ring", "background", 3, "the focus ring on white"],
  ["ring", "cream", 3, "the focus ring on cream"],
]

describe("the token layers", () => {
  it("the map holds no value of its own: every colour and corner points at the theme", () => {
    const map = tokens.replace(/\/\*[\s\S]*?\*\//g, "").split("@theme inline {")[1]
    for (const m of map.matchAll(/--(color|radius)-([\w-]+):\s*([^;]+);/g)) expect(m[3], `--${m[1]}-${m[2]}`).toMatch(/var\(--/)
    expect(map).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
  })
  it("every theme variable has a utility: --name is mapped as --color-name", () => {
    const resolved = resolveTheme(root)
    const colours = Object.keys(root).filter((n) => /^#[0-9a-fA-F]{6}$/.test(resolved[n]))
    expect(colours.length).toBeGreaterThan(40)
    for (const name of colours) expect(tokens, name).toContain(`--color-${name}: var(--${name});`)
  })
  it("a value is typed once: no two theme variables share a hex, except white", () => {
    const seen = new Map<string, string>()
    for (const [name, v] of Object.entries(root)) {
      if (!v.startsWith("#") || v.toUpperCase() === "#FFFFFF") continue
      expect(seen.get(v.toUpperCase()), `${name} repeats ${v}; point at the other with var()`).toBeUndefined()
      seen.set(v.toUpperCase(), name)
    }
  })
})

describe("everything is a token", () => {
  const base = read("base.css").replace(/\/\*[\s\S]*?\*\//g, "")
  it("base.css defines no size, colour, duration or easing of its own for the type roles and motion", () => {
    for (const line of base.split("\n").filter((l) => l.startsWith("@utility type-"))) {
      expect(line, line.slice(0, 40)).toMatch(/font-size: var\(--type-/)
      // the website's running text sets size and line only; weight stays on the element
      if (!/type-(site|ui)-(fine|small|body|large|xl|2xl|3xl|4xl) /.test(line)) expect(line).toMatch(/font-weight: var\(--font-weight-/)
      expect(line).not.toMatch(/letter-spacing: [0-9]/)
    }
    expect(base).not.toMatch(/--motion-[\w-]+:\s*[0-9c]/)
    expect(base).not.toMatch(/#[0-9a-fA-F]{6}\b/)
  })
  it("the ladder, the weights, the shadows, the control heights and the one radius, spacing and tracking are in the theme", () => {
    for (const name of ["radius", "spacing", "tracking-normal", "font-display", "font-sans", "text-xs", "text-base", "text-7xl", "font-weight-normal", "font-weight-bold", "shadow-xs", "shadow-xl", "control-sm", "control", "control-touch", "control-xl", "section-y", "gutter", "motion-fast", "motion-ease", "type-title", "type-admin-body"]) expect(root, name).toHaveProperty(name)
  })
  it("the shared controls read the control heights", () => {
    const ui = (f: string) => readFileSync(join(process.cwd(), "src/components/ui", f), "utf8")
    expect(ui("button.tsx")).not.toMatch(/["\s:](?:h|w)-(?:8|9|10|11|12|14)["\s]/)
    expect(ui("input.tsx")).toContain("h-(--control)")
    // the one select is the native `blocks/SelectField` (the Radix ui/select had no user and was removed, Dec 27 2026)
    expect(readFileSync(join(process.cwd(), "src/components/blocks/SelectField.tsx"), "utf8")).toContain("min-h-(--control-touch)")
    for (const f of ["command.tsx", "sheet.tsx", "table.tsx", "tabs.tsx"]) expect(ui(f)).toMatch(/h-\(--control/)
    // one corner on every button size: the variant base sets it, no size overrides it
    expect(ui("button.tsx").split("size: {")[1].split("defaultVariants")[0]).not.toMatch(/"[^"\n]*rounded-/)
  })
})

describe("a theme set on part of a page", () => {
  it("every pointer is declared again in a data-theme scope, and no value is", () => {
    const values = declarationsOf(tokens, ":root")
    const pointers = declarationsOf(tokens, ":root, [data-theme]")
    for (const [name, v] of Object.entries(values)) expect(v, name).not.toMatch(/var\(--/)
    for (const [name, v] of Object.entries(pointers)) expect(v, name).toMatch(/var\(--[\w-]+\)/)
  })
})

describe("the theme", () => {
  const theme = resolveTheme(root)
  it.each(PAIRS)("%s on %s is at least %s (%s)", (fg, bg, min) => {
    expect(contrastOf(theme[fg], theme[bg])).toBeGreaterThanOrEqual(min)
  })
  it("the status chips keep AA: the ink over its own tint", () => {
    expect(contrastOf(theme["primary-deep"], mixOf(theme.primary, theme.background, 0.1))).toBeGreaterThanOrEqual(4.5)
    expect(contrastOf(theme.navy, mixOf(theme.navy, theme.background, 0.1))).toBeGreaterThanOrEqual(7)
  })
})
