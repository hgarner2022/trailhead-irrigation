import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"
import { DEFAULT_PRICES } from "@/lib/catalogue/prices"
import { seasonPassTable } from "@/lib/season-pass"

// The owner's rule (Dec 18 2026): a price or the phone changed in Settings must reach the website. The marketing pages and sections read them through
// `loadSiteFacts` (src/lib/site/facts.ts); a catalogue price or the company's phone typed in (site) or sections/ again fails here. ALLOWED only shrinks:
// each entry says why the file still types one. Blog posts' prose (src/lib/blog.ts) is out of scope: prices inside long-form copy stay as written.
// The marketing pages and sections, and the data modules only they read.
const ROOTS = ["src/app/(site)", "src/components/sections", "src/lib/city-data.ts", "src/lib/nav.ts", "src/lib/seo.ts", "src/lib/site/published-text.ts"].map((d) => join(process.cwd(), d))
const PHONE = /692-?7270|6927270/

const p = DEFAULT_PRICES
const table = seasonPassTable(p.passVisits)
/** Every number the catalogue publishes at the defaults: a "$N" with one of these, not part of a larger figure, is a typed catalogue price. */
const CATALOGUE_DOLLARS = new Set(
  [
    p.turnOn.price, p.turnOn.extraZonePrice, p.inspection.price, p.blowout.price, p.blowout.extraZonePrice, p.repair.hourly, p.repair.visit,
    p.rachio.controller8Zone, p.rachio.controller16Zone, p.seasonPassFrom, p.inspectionFrom,
    ...table.flatMap((r) => [r.turnOn, r.blowout, r.total, r.totalWithInspection]),
  ].map(String),
)
const DOLLAR = /\$(\d[\d,]*)(?![\d,.]*\d)/g

const ALLOWED: Record<string, string> = {}
/** Text that holds a figure equal to a catalogue price but is not one (a city's own rebate), by the words around it. */
const ALLOWED_TEXT: Record<string, string> = {
  "Up to $115 total": "Longmont's own rebate total (llms.txt), not a Trailhead price",
}

function files(dir: string): string[] {
  if (statSync(dir).isFile()) return [dir]
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}
const isCode = (path: string) => /\.(ts|tsx)$/.test(path) && !/\.(test|stories)\.tsx?$/.test(path)
const isComment = (line: string) => /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line)

function typed(): string[] {
  const found: string[] = []
  for (const path of ROOTS.flatMap(files).filter(isCode)) {
    const name = relative(process.cwd(), path)
    if (name in ALLOWED) continue
    readFileSync(path, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (isComment(line) || Object.keys(ALLOWED_TEXT).some((t) => line.includes(t))) return
        // `${dollars(x)}` and `$${x}` are read values, not typed ones
        const prices = [...line.matchAll(DOLLAR)].map((m) => m[1]!.replace(/,/g, "")).filter((n) => CATALOGUE_DOLLARS.has(n))
        if (PHONE.test(line) || prices.length) found.push(`${name}:${i + 1}  ${line.trim().slice(0, 100)}`)
      })
  }
  return found
}

describe("no phone or catalogue price typed in the marketing pages and sections", () => {
  it("reads them from Settings (loadSiteFacts) everywhere outside the listed files", () => {
    expect(typed(), "the phone and the prices are Settings (src/lib/site/facts.ts), not code").toEqual([])
  })
  it("catches a typed price or phone", () => {
    expect([..."A blowout is $95 for up to 6 zones.".matchAll(DOLLAR)].map((m) => m[1])).toEqual(["95"])
    expect(CATALOGUE_DOLLARS.has("95") && CATALOGUE_DOLLARS.has("145") && CATALOGUE_DOLLARS.has("350")).toBe(true)
    expect([..."up to $3,000 and $1,500".matchAll(DOLLAR)].map((m) => m[1]!.replace(/,/g, "")).some((n) => CATALOGUE_DOLLARS.has(n))).toBe(false)
    expect(PHONE.test("call (970) 692-7270")).toBe(true)
  })
  it("has no stale allowance", () => {
    for (const name of Object.keys(ALLOWED)) expect(statSync(join(process.cwd(), name)).isFile(), name).toBe(true)
    const text = ROOTS.flatMap(files).filter(isCode).map((f) => readFileSync(f, "utf8")).join("\n")
    for (const t of Object.keys(ALLOWED_TEXT)) expect(text.includes(t), `${t} is gone: take it off ALLOWED_TEXT`).toBe(true)
  })
})
