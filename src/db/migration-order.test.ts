// @vitest-environment node
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * Drizzle applies a migration only when its journal time is later than the newest one the database already has. A migration written on a branch before another branch's,
 * and merged after it, would carry an earlier time and be skipped on the live database with no error. This fails the pull request instead: give the later-merged
 * migration a new `when` (and the next number).
 */
describe("the migration journal", () => {
  const journal = JSON.parse(readFileSync(join(process.cwd(), "drizzle/meta/_journal.json"), "utf8")) as { entries: { idx: number; when: number; tag: string }[] }
  it("lists every migration later than the one before it", () => {
    const late = journal.entries.filter((e, i) => i > 0 && e.when <= journal.entries[i - 1]!.when).map((e) => e.tag)
    expect(late).toEqual([])
  })
  it("numbers them in order with no gap or repeat", () => {
    expect(journal.entries.map((e) => e.idx)).toEqual(journal.entries.map((_, i) => i))
  })
})
