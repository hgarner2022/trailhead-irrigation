// @vitest-environment node
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { sampleInspectionDays } from "./inspection-sample"

// "Add July inspection" on the live account page must offer the server's open times for the customer's yard (`passes.inspectionDays`), never made-up sample days. This walks every module the
// live page reaches through its imports and fails if one of them could hand the dialog sample days: `fixtureCalendarDays` / `fixtureDayTimes` used anywhere but where they are defined, or the
// stories' `sampleInspectionDays`.

const SRC = resolve(__dirname, "../..")
const PAGE = join(SRC, "app/(account)/account/pass/page.tsx")
const DEFINES_FIXTURES = join(SRC, "lib/booking/day-time.ts")

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null
  if (!base) return null
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) if (existsSync(candidate) && /\.tsx?$/.test(candidate)) return candidate
  return null
}

function reachable(entry: string): Set<string> {
  const seen = new Set<string>()
  const stack = [entry]
  while (stack.length) {
    const file = stack.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    const text = readFileSync(file, "utf8")
    for (const m of text.matchAll(/(?:import|export)\s[^"']*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
      const next = resolveImport(file, m[1] ?? m[2]!)
      if (next && !/\.(test|stories)\.tsx?$/.test(next)) stack.push(next)
    }
  }
  return seen
}

describe("the live account's July inspection days", () => {
  it("never reach sample days: the pass page's modules use no fixture days", () => {
    const files = reachable(PAGE)
    expect(files.has(join(SRC, "components/blocks/AddInspectionDialog.tsx"))).toBe(true)
    expect(files.has(join(SRC, "lib/pass/server/inspection-days.ts"))).toBe(true)
    const offenders = [...files].filter((f) => f !== DEFINES_FIXTURES && /\b(fixtureCalendarDays|fixtureDayTimes|sampleInspectionDays)\b/.test(readFileSync(f, "utf8")))
    expect(offenders.map((f) => f.slice(SRC.length + 1))).toEqual([])
  })

  it("the stories' sample days follow the same day-or-Preference rule", () => {
    expect(sampleInspectionDays("2027-04-14")).toEqual([])
    const days = sampleInspectionDays("2027-06-20")
    expect(days.length).toBeGreaterThan(0)
    expect(days.every((d) => d.day >= "2027-07-01" && d.day <= "2027-07-31")).toBe(true)
  })
})
