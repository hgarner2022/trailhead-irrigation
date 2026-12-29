import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { cn, TYPE_ROLES } from "./utils"

describe("cn and the type roles", () => {
  it("knows every type role the CSS defines", () => {
    const dir = join(process.cwd(), "src/app")
    const css = readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(dir, f), "utf8")).join("\n")
    const defined = [...new Set([...css.matchAll(/@utility (type-[a-z0-9-]+)/g)].map((m) => m[1]!))].sort()
    expect([...TYPE_ROLES].sort()).toEqual(defined)
  })
  it("lets a role replace a component's own size and line height, and the later of a role and a raw size win", () => {
    expect(cn("text-sm font-medium leading-none", "type-body")).toBe("font-medium type-body")
    expect(cn("type-body", "text-sm")).toBe("text-sm")
    expect(cn("type-meta text-muted-foreground")).toBe("type-meta text-muted-foreground")
  })
})
