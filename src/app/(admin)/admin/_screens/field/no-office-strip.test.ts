import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// Round 3 removed the strip above the team app ("Ryan, your own visits" with an "Open the office" button); it came back in the walkthrough's Ryan-in-the-field view. It must not be drawn anywhere in the prototypes, and the
// office's message dialog must not be reachable from the phone app's own files except through `MessageDialog`'s redirect.
const SRC = join(process.cwd(), "src")
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mdx)$/.test(n) ? [p] : [] })
const files = walk(SRC).filter((f) => !f.endsWith("no-office-strip.test.ts"))

describe("the prototypes", () => {
  it("never draw the strip above the team app", () => {
    for (const f of files) {
      const text = readFileSync(f, "utf8")
      expect(text, f).not.toContain("your own visits")
      expect(text, f).not.toContain("Open the office")
    }
  })
  it("never open the office's message dialog from the phone app: the field's files import none of it but the stop's redirecting Text", () => {
    const field = files.filter((f) => f.includes("/_screens/field/") && !f.includes(".stories.") && !f.includes(".test."))
    const users = field.filter((f) => readFileSync(f, "utf8").includes("design/MessageDialog"))
    expect(users.map((f) => f.split("/").pop())).toEqual(["AtVisitScreen.tsx"])
  })
})
