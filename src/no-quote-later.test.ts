import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// The owner retired the old placeholder price words everywhere (Dec 9 2026, matching Jobber): an unpriced job or line reads "$0" and the
// "Needs a quote" pill says why. This fails if the words come back anywhere in src/ (the phrase is built here so this file is not a hit).
const PHRASE = ["Quote", "later"].join(" ")

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx|mdx?|json)$/.test(name) ? [path] : []
  })
}

describe("retired words", () => {
  it(`never writes "${PHRASE}" in src/`, () => {
    const hits = files(join(process.cwd(), "src")).filter((f) => readFileSync(f, "utf8").toLowerCase().includes(PHRASE.toLowerCase()))
    expect(hits).toEqual([])
  })
})
