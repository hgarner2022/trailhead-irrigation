import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { storyNameFromExport, toId } from "storybook/internal/csf"
import { CUSTOMER_JOURNEYS } from "./journeys"
import { REVIEW_PARTS } from "./review-steps"
import { CUSTOMER_COVERS, CUSTOMER_DS_COVERS, NOT_A_SCREEN } from "../_flows/walkthrough/walk-covers"
import { SITUATIONS } from "../_flows/walkthrough/situations"
import { STEPS } from "../_flows/walkthrough/routes"
import { ZERO_STATES } from "../_flows/walkthrough/zero-states"
import { ADMIN_COVERS, ADMIN_DS_COVERS } from "../(admin)/admin/_screens/design/walkthrough/walk-covers"
import { OFFICE_STEPS, TECH_STEPS } from "../(admin)/admin/_screens/design/walkthrough/walk-guide"
import { EMPTY } from "../(admin)/admin/_screens/design/walkthrough/empty-screens"

// Walk coverage (Hannah, Dec 1 2026: "zero states weren't added into the prototype, what else did you miss?"). Every story the review checklists list (the journeys, the review parts, the ids the
// 2026-11-30 audit names, and the Design system's empty, error and loading items) must be reachable by clicking inside one of the two walks, through the registry each walk exports
// (`walk-covers.ts`), or be named here with the reason it cannot be. The table is printed on every run.

function storyFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? storyFiles(join(dir, e.name)) : e.name.endsWith(".stories.tsx") ? [join(dir, e.name)] : []))
}
function allStoryIds(): Set<string> {
  const ids = new Set<string>()
  for (const file of storyFiles(join(process.cwd(), "src"))) {
    const text = readFileSync(file, "utf8")
    const title = text.match(/title:\s*"([^"]+)"/)?.[1]
    if (!title) continue
    for (const m of text.matchAll(/^export const (\w+)/gm)) ids.add(toId(title, storyNameFromExport(m[1]!)))
  }
  return ids
}
const auditIds = (stories: Set<string>): string[] => {
  const dir = join(process.cwd(), "docs/audit/2026-11-30")
  const found = new Set<string>()
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".md"))) for (const m of readFileSync(join(dir, f), "utf8").matchAll(/[a-z0-9]+(?:-[a-z0-9]+)*--[a-z0-9-]+/g)) if (stories.has(m[0])) found.add(m[0])
  return [...found]
}
const dsNames = (file: string): string[] => [...readFileSync(join(process.cwd(), "src/app/_design-system", file), "utf8").matchAll(/<DsItem name="([^"]+)"/g)].map((m) => `ds:${m[1]}`)

/** What no click reaches, and why. Each is a real gap in a walk, said plainly. */
const CANNOT: Record<string, string> = {
  "customer-walkthrough-clickable--season-pass-page-screen": "the website's Season Pass page: no account screen links to it; the walk enters the pass path from the booking form (Buy a Season Pass)",
  "screens-pay--phone-cancelled": "a pay link for an invoice Ryan voided: the walk has no way to void an invoice from the office side yet",
  "blocks-cancelvisitsheet--refused-phone": "Cancel refused inside 24 hours: the walk's Cancel is never refused (Home, Visit tomorrow, shows Text Ryan instead)",
  "screens-checkout--contact-terms-line": "the old checkout's terms line: that screen is replaced by the booking form's Season Pass path",
  "screens-checkout--mid-season": "the old checkout, mid season: replaced by the booking form's Season Pass path",
  "screens-checkout--walkthrough": "the old checkout walk: replaced by the customer walk's Buy a Season Pass step",
  "admin-records-as-pages--lines-editable": "changing the lines: the walk's job page shows What's included, but its Edit does nothing (it is the read-only card, not the line editor)",
  "admin-records-as-pages--lines-refused-paid": "lines that cannot change on a paid job: needs the line editor, which the walk's job page does not have",
  "admin-tech-view-paid--card-failed": "a card that does not go through: the field view has no failing card",
  "ds:EmptyState, receipt": "no screen of the product draws the receipt scene (receipts are per visit, never a list)",
}

describe("walk coverage", () => {
  const stories = allStoryIds()
  const checklist = new Set<string>([...[...CUSTOMER_JOURNEYS, ...REVIEW_PARTS].flatMap((p) => p.steps.map((s) => s.id)), ...auditIds(stories), ...dsNames("CustomerStates.tsx"), ...dsNames("AdminStates.tsx")])
  const registry = new Map<string, string>()
  const add = (side: string, r: Record<string, string>) => Object.entries(r).forEach(([id, at]) => registry.set(id, `${side} ${at}`))
  add("customer", CUSTOMER_COVERS)
  add("customer", CUSTOMER_DS_COVERS)
  add("admin", ADMIN_COVERS)
  add("admin", ADMIN_DS_COVERS)
  // a Design system item named in both walks' lists is reached by either
  const reached = (id: string) => registry.has(id)

  it("prints the table: every checklist story and where a click reaches it", () => {
    const rows = [...checklist].sort().map((id) => `${reached(id) ? "yes" : NOT_A_SCREEN[id] ? "n/a" : "NO "}  ${id}  ->  ${registry.get(id) ?? NOT_A_SCREEN[id] ?? CANNOT[id] ?? "not in a walk"}`)
    const unreached = [...checklist].filter((id) => !reached(id) && !NOT_A_SCREEN[id])
    process.stdout.write(`\nWalk coverage: ${checklist.size} checklist stories, ${[...checklist].filter(reached).length} reachable, ${unreached.length} not (${unreached.filter((i) => CANNOT[i]).length} explained)\n${process.env.WALK_TABLE ? rows.join("\n") : unreached.map((id) => `NO  ${id}  ->  ${CANNOT[id] ?? "not in a walk"}`).join("\n")}\n`)
    expect(unreached.filter((id) => !CANNOT[id])).toEqual([])
  })

  it("registers only stories that exist", () => {
    const stale = [...registry.keys(), ...Object.keys(NOT_A_SCREEN), ...Object.keys(CANNOT)].filter((id) => !id.startsWith("ds:") && !stories.has(id))
    expect(stale).toEqual([])
  })

  it("points each customer entry at a real step and situation", () => {
    const steps = new Set<string>(STEPS.map((s) => s.key))
    for (const [id, at] of Object.entries({ ...CUSTOMER_COVERS, ...CUSTOMER_DS_COVERS })) {
      const [step, sit] = at.split(":")
      expect(steps.has(step!), id).toBe(true)
      if (sit) expect(SITUATIONS[step as keyof typeof SITUATIONS]?.options.some((o) => o.key === sit), `${id} -> ${at}`).toBe(true)
    }
  })

  it("points each admin entry at a real step", () => {
    const office = new Set(OFFICE_STEPS.map((s) => s.key))
    const tech = new Set<string>(TECH_STEPS.map((s) => s.key))
    for (const [id, at] of Object.entries({ ...ADMIN_COVERS, ...ADMIN_DS_COVERS })) {
      const [who, key] = at.split(":")
      expect((who === "office" ? office : tech).has(key!), `${id} -> ${at}`).toBe(true)
    }
  })

  it("lists every empty and error screen as a step of its own", () => {
    const steps = new Set(OFFICE_STEPS.map((s) => s.key))
    for (const e of EMPTY) expect(steps.has(`empty-${e.value}`)).toBe(true)
    expect(TECH_STEPS.map((s) => s.key)).toEqual(expect.arrayContaining(["nothingToday", "allDone", "nothingAhead", "notTheirs"]))
    const pairs = ZERO_STATES.flatMap((g) => g.states)
    for (const z of pairs) expect(SITUATIONS[z.step]?.options.some((o) => o.key === z.sit), `${z.step}:${z.sit}`).toBe(true)
    expect(pairs.length).toBeGreaterThanOrEqual(25)
  })
})
