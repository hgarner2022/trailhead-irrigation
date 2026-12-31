// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// Mapbox must stay free: every call passes the usage counter, so every call lives in ONE file. This fails when anything else names the Mapbox API host
// or reads the server token (docs/MAPBOX.md). The browser map (day-map-style.ts) is the one other file: it asks only whether Mapbox serves its streets to this address,
// with the PUBLIC token (NEXT_PUBLIC_MAPBOX_TOKEN). Map loads are a separate allowance from the drive times counted here.

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path)
    return /\.(ts|tsx|mjs|js)$/.test(name) && !/\.(test|stories)\.(ts|tsx)$/.test(name) ? [path] : []
  })
const source = files("src")
const outside = (allowed: string[], pattern: RegExp) => source.filter((p) => !allowed.includes(p) && pattern.test(readFileSync(p, "utf8")))

describe("every Mapbox call goes through one guarded door", () => {
  it("only mapbox.ts and the browser map name api.mapbox.com", () => {
    expect(outside(["src/lib/scheduling/server/mapbox.ts", "src/components/blocks/day-map-style.ts"], /api\.mapbox\.com/)).toEqual([])
  })
  it("the browser map asks for no drive times", () => {
    expect(readFileSync("src/components/blocks/day-map-style.ts", "utf8")).not.toMatch(/directions|optimized-trips/)
  })
  it("only mapbox.ts reads the server token", () => {
    expect(outside(["src/lib/scheduling/server/mapbox.ts"], /(?<!NEXT_PUBLIC_)MAPBOX_TOKEN/)).toEqual([])
  })
  it("the door reserves from the counter before it calls", () => {
    expect(readFileSync("src/lib/scheduling/server/mapbox.ts", "utf8")).toMatch(/reserve\(opts\.db[\s\S]*callOnce\(/)
  })
})
