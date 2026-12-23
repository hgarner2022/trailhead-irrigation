import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"

// Hannah, Dec 1 2026: "this should always be backend data, not hard coded". No season date may be written in code that decides behaviour: the dates come from Settings › Services (each service's
// bookable dates) and Season Pass timing, through `seasonTiming` (src/lib/settings/season-windows.ts). The seed (`defaults.ts`), tests, stories and the fixtures listed below may name them; any other file
// that does fails here, so a hard-coded date cannot creep back. The lint-style test of the design gate's debt list: an addition to ALLOWED needs a reason beside it.
const ROOT = join(process.cwd(), "src")
const SEASON_DAYS = "10-01|11-15|04-15|05-31|07-01|07-31|05-01|05-15|10-08|10-20|10-31|11-01"
/** a bare "MM-DD" literal, or a season-year template followed by one: `${season}-04-15` */
const BARE = new RegExp(`["'\`](${SEASON_DAYS})["'\`]`)
const TEMPLATE = new RegExp(`\\$\\{[^}]+\\}-(${SEASON_DAYS})`)
const DATED = new RegExp(`["'\`]\\d{4}-(${SEASON_DAYS})["'\`]`)

/** any month or day hung on a season: `${season}-10-31`, `${p.season}-10` */
const ON_SEASON = /\$\{[^}]*season[^}]*\}-(?!01-01)\d\d/i
/** a season's month typed as a value: `"May"`, `'October'`; a line that lists the calendar's months is a calendar */
const MONTH_WORD = /(["'])(April|May|July|October|November)\1/
const isCalendar = (line: string) => /January|"Jan"/.test(line) || /"July", "August"/.test(line)

/** the review and walkthrough pages, which show sample people and are served to no customer */
const SAMPLE = /^src\/app\/_(flows|review|design-system)\//

/** one function of a live file: the stand-in days of the stories and the unwired prototype (`fixtureOffers`) */
const SAMPLE_LINE = /checkout-days\.ts$/
const isSampleLine = (name: string, line: string) => SAMPLE_LINE.test(name) && line.includes("make([[")

const ALLOWED: Record<string, string> = {
  "src/lib/settings/defaults.ts": "the seed: populates an empty database and the Storybook fixtures",
  "src/lib/admin/fixtures/snapshot.json": "the anonymised admin snapshot, held to the seed by snapshot.test.ts",
  "src/lib/booking/day-time.ts": "fixture calendar days for stories, not a season date",
  "src/app/_flows/walkthrough/walk-data.ts": "the walkthrough's fixture days",
  "src/lib/reviews.ts": "review dates",
  "src/lib/freeze-data.ts": "NOAA frost dates",
  "src/app/sitemap.ts": "page revision dates",
  "src/lib/season-pass.ts": "`when` of DEFAULT_VISITS, the marketing price table's month words (/season-pass, a page Hannah words); no app screen reads them",
  "src/app/(admin)/admin/_screens/visits-fixture.ts": "story fixtures",
  "src/app/(admin)/admin/_screens/jobs-fixture.ts": "story fixtures",
  "src/app/(admin)/admin/_screens/invoices/invoices-fixture.ts": "story fixtures",
  "src/app/(admin)/admin/_screens/design/invoice-fixtures.ts": "prototype fixtures",
  "src/app/(account)/account/_screens/account-fixtures.ts": "story fixtures",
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
      if (name in ALLOWED || SAMPLE.test(name)) continue
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(line) || isSampleLine(name, line)) return
          if (BARE.test(line) || TEMPLATE.test(line) || DATED.test(line) || ON_SEASON.test(line) || (MONTH_WORD.test(line) && !isCalendar(line) && !line.includes(".describe("))) found.push(`${name}:${i + 1}  ${line.trim().slice(0, 100)}`)
        })
    }
    expect(found, "season dates belong to Settings (seasonTiming), not to code").toEqual([])
  })
  it("has no stale allowance", () => {
    for (const name of Object.keys(ALLOWED)) expect(statSync(join(process.cwd(), name)).isFile(), name).toBe(true)
  })
})
