import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"

// The owner, Dec 18 2026: every business value that can change is backend data. The ZIP codes Trailhead serves come from Settings, Service area, through `serviceAreaOf` /
// `loadServiceArea` (src/lib/settings/service-area.ts), and the Google review count from `reviewCountOf` (src/lib/settings/reviews.ts). The seed (`defaults.ts`), tests, stories and
// fixtures may type them; any other file that does fails here, so a typed ZIP list, town list, town sentence or review count cannot creep back. The marketing site's pages and
// sections are static content written in prose (their own pass reads the backend); they are left out by folder. ALLOWED only shrinks: each entry says why the file still types them.
const ROOT = join(process.cwd(), "src")

const PATTERNS: Record<string, RegExp> = {
  /** a ZIP-to-town entry: "80516": "Erie" */
  zips: /"8\d{4}"\s*:\s*"(Erie|Longmont|Louisville|Lafayette|Firestone|Broomfield)"/,
  /** the six towns as a list */
  towns: /"Erie",\s*"Longmont",\s*"Louisville",\s*"Lafayette",\s*"Firestone",\s*"Broomfield"/,
  /** the six towns as a sentence */
  sentence: /Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield/,
  /** a review count typed as a number */
  reviews: /reviewCount\s*:\s*"?\d|\b39 (reviews|ratings)\b/,
}

/** Marketing content the owner's other pass owns: static prose and schema, read at build time. */
const MARKETING = [/^src\/app\/\(site\)\//, /^src\/components\/sections\//, /^src\/lib\/blog\.ts$/]

const ALLOWED: Record<string, { patterns: (keyof typeof PATTERNS)[]; why: string }> = {
  "src/lib/settings/defaults.ts": { patterns: ["zips"], why: "the seed: DEFAULT_SERVICE_AREA and DEFAULT_REVIEW_COUNT, what an organization with no saved value reads" },
  "src/lib/admin/types.ts": { patterns: ["towns"], why: "TOWN_NAMES: the cities the database can store (the `town` enum), not which are served" },
  "src/db/schema.ts": { patterns: ["towns"], why: "the `town` enum itself; a seventh city needs a migration" },
  "src/lib/seo.ts": { patterns: ["towns"], why: "marketing (static): LocalBusiness areaServed in the site's schema" },
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}
const isCode = (path: string) => /\.(ts|tsx)$/.test(path) && !/\.(test|stories)\.tsx?$/.test(path) && !/fixture/i.test(path)

describe("no service area or review count typed in code", () => {
  it("types none outside the seed, the fixtures, the tests, the marketing content and the listed files", () => {
    const found: string[] = []
    for (const path of files(ROOT).filter(isCode)) {
      const name = relative(process.cwd(), path)
      if (MARKETING.some((m) => m.test(name))) continue
      const allowed = ALLOWED[name]?.patterns ?? []
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(line)) return
          for (const [key, re] of Object.entries(PATTERNS)) if (!allowed.includes(key as keyof typeof PATTERNS) && re.test(line)) found.push(`${name}:${i + 1} (${key})  ${line.trim().slice(0, 100)}`)
        })
    }
    expect(found, "the service area and the review count belong to Settings (loadServiceArea, reviewCountOf), not to code").toEqual([])
  })
  it("has no stale allowance", () => {
    for (const [name, { patterns }] of Object.entries(ALLOWED)) {
      expect(statSync(join(process.cwd(), name)).isFile(), name).toBe(true)
      const text = readFileSync(join(process.cwd(), name), "utf8")
      for (const key of patterns) expect(PATTERNS[key]!.test(text), `${name} no longer types ${key}: take it off ALLOWED`).toBe(true)
    }
  })
})
