// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// Jev may never cost by surprise or change anything (docs/JEV.md): the model is reached through ONE file, which sets the cost aside first, and Jev's code names no call that writes or sends.

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path)
    return /\.(ts|tsx|mjs|js)$/.test(name) && !/\.(test|stories)\.(ts|tsx)$/.test(name) ? [path] : []
  })
const source = files("src").map((path) => ({ path, text: readFileSync(path, "utf8") }))
const naming = (pattern: RegExp) => source.filter((f) => pattern.test(f.text)).map((f) => f.path)
const DOOR = "src/lib/jev/door.ts"

describe("every model call goes through one guarded door", () => {
  it("only door.ts names the API, reads the key or loads the SDK (run.ts takes its types)", () => {
    expect(naming(/api\.anthropic\.com/)).toEqual([DOOR])
    expect(naming(/readOptionalEnv\("ANTHROPIC_API_KEY"\)|process\.env\.ANTHROPIC/)).toEqual([DOOR])
    expect(naming(/^import (?!type).*@anthropic-ai\/sdk|import\(["']@anthropic-ai\/sdk/m)).toEqual([DOOR])
  })
  it("the door sets the worst cost aside before it calls", () => {
    expect(readFileSync(DOOR, "utf8")).toMatch(/reserveSpend\([\s\S]*messages\.create\(/)
  })
  it("Jev's code calls the three schedule reads and nothing that writes or sends", () => {
    const jev = source.filter((f) => /^src\/(lib|api\/v1)\/jev\//.test(f.path))
    const called = jev.flatMap((f) => [...f.text.matchAll(/callApi\(ctx, (\w+)/g)].map((m) => m[1]))
    expect([...new Set(called)].sort()).toEqual(["scheduleCheck", "scheduleFindTime", "scheduleSuggest"])
    const writers = jev.filter((f) => !["src/lib/jev/spend.ts", "src/lib/jev/log.ts"].includes(f.path) && /\.(insert|update|delete)\(|queueMessage|recordEvent|messaging|stripe/.test(f.text))
    expect(writers.map((f) => f.path)).toEqual([])
  })
})
