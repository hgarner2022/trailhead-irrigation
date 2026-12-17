import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"

// Hannah, Dec 1 2026: "this should always be backend data, not hard coded". No season date may be written in code that decides behaviour: the dates come from Settings › Services (each service's
// bookable dates) and Season Pass timing, through `seasonTiming` (src/lib/settings/season-windows.ts). The seed (`defaults.ts`), tests, stories and the fixtures listed below may name them; any other file
// that does fails here, so a hard-coded date cannot creep back. The lint-style test of the design gate's debt list: an addition to ALLOWED needs a reason beside it.
const ROOT = join(process.cwd(), "src")
const SEASON_DAYS = "10-01|11-15|04-15|05-31|07-01|07-31|05-01|05-15"
/** a bare "MM-DD" literal, or a season-year template followed by one: `${season}-04-15` */
const BARE = new RegExp(`["'\`](${SEASON_DAYS})["'\`]`)
const TEMPLATE = new RegExp(`\\$\\{[^}]+\\}-(${SEASON_DAYS})`)
const DATED = new RegExp(`["'\`]\\d{4}-(${SEASON_DAYS})["'\`]`)

const ALLOWED: Record<string, string> = {
  "src/lib/settings/defaults.ts": "the seed: populates an empty database and the Storybook fixtures",
  "src/lib/admin/fixtures/snapshot.json": "the anonymised admin snapshot, held to the seed by snapshot.test.ts",
  "src/lib/booking/day-time.ts": "fixture calendar days for stories, not a season date",
  "src/app/_flows/walkthrough/walk-data.ts": "the walkthrough's fixture days",
  "src/lib/reviews.ts": "review dates",
  "src/lib/freeze-data.ts": "NOAA frost dates",
  "src/app/sitemap.ts": "page revision dates",
  "src/app/(admin)/admin/_screens/design/reports/report-world.ts": "the Reports prototype's sample world (Storybook only): the days its sample visits and invoices fall on",
  "src/app/(admin)/admin/_screens/design/reports/report-quotes-world.ts": "the Reports prototype's sample quotes (Storybook only): the days they were sent and decided",
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}
const isCode = (path: string) => /\.(ts|tsx)$/.test(path) && !/\.(test|stories)\.tsx?$/.test(path)

describe("no season date in code that decides behaviour", () => {
  it("writes none outside the seed, the fixtures and the tests", () => {
    const found: string[] = []
    for (const path of files(ROOT).filter(isCode)) {
      const name = relative(process.cwd(), path)
      if (name in ALLOWED) continue
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(line)) return
          if (BARE.test(line) || TEMPLATE.test(line) || DATED.test(line)) found.push(`${name}:${i + 1}  ${line.trim().slice(0, 100)}`)
        })
    }
    expect(found, "season dates belong to Settings (seasonTiming), not to code").toEqual([])
  })
  it("has no stale allowance", () => {
    for (const name of Object.keys(ALLOWED)) expect(statSync(join(process.cwd(), name)).isFile(), name).toBe(true)
  })
})
