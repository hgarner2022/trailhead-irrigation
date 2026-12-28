// Reads the token CSS as data, for the tests that hold the tokens to their rules (src/app/themes.test.ts,
// src/lib/field/tokens.test.ts). Pure: text in, values out. Not imported by any screen.

/** The declarations of the first rule whose selector is exactly `selector`: name (without the two dashes) to raw value. */
export function declarationsOf(css: string, selector: string): Record<string, string> {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "")
  const at = bare.indexOf(`${selector} {`)
  if (at < 0) return {}
  const body = bare.slice(bare.indexOf("{", at) + 1, bare.indexOf("}", at))
  const out: Record<string, string> = {}
  for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim()
  return out
}

/** Layer 1 of tokens.css, as written: the values block and the pointers block together. */
export function themeLayer(tokensCss: string): Record<string, string> {
  return { ...declarationsOf(tokensCss, ":root"), ...declarationsOf(tokensCss, ":root, [data-theme]") }
}

/** A theme as final values: `overrides` laid over `base`, every `var(--name)` followed to the value it points at. */
export function resolveTheme(base: Record<string, string>, overrides: Record<string, string> = {}): Record<string, string> {
  const raw = { ...base, ...overrides }
  const value = (name: string, depth = 0): string => {
    const v = raw[name]
    const alias = v?.match(/^var\(--([\w-]+)\)$/)
    return alias && depth < 8 ? value(alias[1], depth + 1) : v
  }
  return Object.fromEntries(Object.keys(raw).map((name) => [name, value(name)]))
}

const channel = (hex: string, i: number) => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5)

/** WCAG contrast ratio of two six-digit hex colours. */
export function contrastOf(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** `fg` at `alpha` over `bg`, as a hex: what a tint such as bg-primary/10 is on the page. */
export function mixOf(fg: string, bg: string, alpha: number): string {
  return "#" + [1, 3, 5].map((i) => Math.round(parseInt(fg.slice(i, i + 2), 16) * alpha + parseInt(bg.slice(i, i + 2), 16) * (1 - alpha)).toString(16).padStart(2, "0")).join("")
}
