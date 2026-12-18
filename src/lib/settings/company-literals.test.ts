import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"

// The owner, Dec 18 2026: "All this should be back-end data. All these things can change. Things that should be settings should be." The business's phone, email and address come from
// Settings, Company settings, through `companyOf` / `loadCompany` (src/lib/settings/company.ts). The seed (`defaults.ts`), tests, stories and fixtures may name them; any other file that
// does fails here, so a typed number or address cannot creep back. ALLOWED only shrinks: each entry says why the file still types them.
const ROOT = join(process.cwd(), "src")
const LITERAL = /692-?7270|6927270|Morgan Circle|ryan@trailheadirrigation\.com/

const ALLOWED: Record<string, string> = {
  "src/lib/settings/defaults.ts": "the seed: DEFAULT_COMPANY, what an organization with no saved company reads",
  "src/app/(site)/privacy/page.tsx": "marketing (static): the privacy policy's legal text names the address and email; the owner rewrites it",
  "src/app/(site)/terms/page.tsx": "marketing (static): the terms' legal text names the address and email; the owner rewrites it",
  "src/components/sections/HomeFAQ.tsx": "marketing (static): an FAQ answer written as one sentence, also in the page's FAQ schema",
  "src/lib/blog.ts": "marketing (static): blog post prose",
  "src/app/_flows/walkthrough/walk-data.ts": "the walkthrough's sample texts (Storybook only)",
  "src/components/blocks/messages/messages-sample.ts": "the Messages drawer's sample texts (Storybook only)",
  "src/app/(admin)/admin/_screens/field/activity-model.ts": "the team app prototype's sample people: Ryan's own login email, not the company's",
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}
const isCode = (path: string) => /\.(ts|tsx)$/.test(path) && !/\.(test|stories)\.tsx?$/.test(path) && !/fixture/i.test(path)

describe("no company phone, email or address typed in code", () => {
  it("writes none outside the seed, the fixtures, the tests and the listed files", () => {
    const found: string[] = []
    for (const path of files(ROOT).filter(isCode)) {
      const name = relative(process.cwd(), path)
      if (name in ALLOWED) continue
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(line)) return
          if (LITERAL.test(line)) found.push(`${name}:${i + 1}  ${line.trim().slice(0, 100)}`)
        })
    }
    expect(found, "the company's details belong to Settings (loadCompany), not to code").toEqual([])
  })
  it("has no stale allowance", () => {
    for (const name of Object.keys(ALLOWED)) {
      expect(statSync(join(process.cwd(), name)).isFile(), name).toBe(true)
      expect(LITERAL.test(readFileSync(join(process.cwd(), name), "utf8")), `${name} no longer types them: take it off ALLOWED`).toBe(true)
    }
  })
})
