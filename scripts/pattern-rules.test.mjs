// Tests for the agreed UX pattern rules (scripts/design-gate/pattern-rules.mjs). Most cases run the rules over one text; the last runs the whole gate on a
// fake src/ tree, as admin-rules.test.mjs does. Run with: npm run test:gate
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { PATTERN_ALLOW, ROLE_ONLY, checkPatternRules, checkStalePatternAllow, patternProblems } from "./design-gate/pattern-rules.mjs"

const ADMIN = ["app", "(admin)", "admin", "_screens"]
const BOOKING = ["app", "(booking)", "booking", "_screens"]
const BLOCKS = ["components", "blocks"]
const check = (dirs, name, text) => patternProblems([...dirs, name].join("/"), text, dirs)

test("the summary box fails anywhere in the app", () => {
  assert.match(check(BOOKING, "Step.tsx", `export const S = () => <p role="alert">Check these before you continue</p>\n`).join(), /summary-box/)
})

test('"(optional)" in a label fails; the hint "Optional." passes', () => {
  assert.match(check(ADMIN, "Form.tsx", `export const F = () => <FormRow label="Check number (optional)"><Input /></FormRow>\n`).join(), /optional-label/)
  assert.match(check(BLOCKS, "Sheet.tsx", `export const F = () => <label><span>Tell Ryan why (optional)</span></label>\n`).join(), /optional-label/)
  assert.deepEqual(check(ADMIN, "Form.tsx", `export const F = () => <FormRow label="Check number" hint="Optional."><Input /></FormRow>\n`), [])
})

test('"Nothing here" fails as screen text; a comment that says it passes', () => {
  assert.match(check(ADMIN, "Day.tsx", `export const D = () => <p>Nothing here</p>\n`).join(), /nothing-here/)
  assert.deepEqual(check(ADMIN, "Day.tsx", `// Nothing here moves money.\nexport const D = () => <p>No visits yet.</p>\n`), [])
})

test('"Preferred" fails; "Preference" passes', () => {
  assert.match(check(BLOCKS, "Card.tsx", `export const C = () => <span>Preferred</span>\n`).join(), /preferred/)
  assert.deepEqual(check(BLOCKS, "Card.tsx", `export const C = () => <span>Preference</span>\n`), [])
})

test("the customer's words: Choose and Reschedule fail on a customer screen and in a customer block, never in the admin", () => {
  assert.match(check(BOOKING, "Day.tsx", `export const D = () => <h2>Choose a day</h2>\n`).join(), /customer-words: .*Choose/)
  assert.match(check(BLOCKS, "RescheduleSheet.tsx", `export const R = () => <Button>Reschedule</Button>\n`).join(), /customer-words: .*Reschedule/)
  assert.match(check(BOOKING, "Card.tsx", `export const C = () => <Button>Add a card</Button>\n`).join(), /customer-words/)
  assert.deepEqual(check(ADMIN, "Pick.tsx", `export const P = () => <option value="">Choose one</option>\n`), [])
  assert.deepEqual(check(BOOKING, "Day.tsx", `export const D = () => <h2>Pick another day</h2>\n`), [])
})

test("an arbitrary text size fails in the admin and not in a customer screen", () => {
  assert.match(check(ADMIN, "Row.tsx", `export const R = () => <span className="text-[11px] text-muted-foreground">x</span>\n`).join(), /admin-text-size: .*text-\[11px\]/)
  assert.deepEqual(check(BOOKING, "Card.tsx", `export const C = () => <span className="text-[11px]">x</span>\n`), [])
})

test("a pattern block with a raw text size fails; another block does not", () => {
  assert.ok(ROLE_ONLY.includes("EmptyState"))
  assert.match(check(BLOCKS, "EmptyState.tsx", `export const E = () => <p className="text-sm text-muted-foreground">x</p>\n`).join(), /roles-only: .*text-sm/)
  assert.deepEqual(check(BLOCKS, "EmptyState.tsx", `export const E = () => <p className="type-admin-body text-muted-foreground">x</p>\n`), [])
})

test("an admin screen or block with a raw text size fails; the prototype pages, the customer's blocks and a role do not", () => {
  const raw = `export const R = () => <p className="text-sm text-muted-foreground">x</p>\n`
  assert.match(check(ADMIN, "Row.tsx", raw).join(), /admin-type-roles: .*text-sm/)
  assert.match(check(BLOCKS, "Chart.tsx", raw).join(), /admin-type-roles: .*text-sm/)
  assert.deepEqual(check(ADMIN, "Row.tsx", `export const R = () => <p className="type-admin-body">x</p>\n`), [])
  assert.deepEqual(check(BLOCKS, "PassCard.tsx", raw), [])
  assert.deepEqual(check(["(admin)", "_screens", "design"], "Page.tsx", raw), [])
  assert.deepEqual(check(BOOKING, "Card.tsx", raw), [])
})

test("every PATTERN_ALLOW entry carries a date and a reason", () => {
  for (const [file, rules] of Object.entries(PATTERN_ALLOW)) for (const [rule, why] of Object.entries(rules)) assert.match(why, /^[A-Z][a-z]{2} \d{1,2} 20\d\d: .+/, `${file} ${rule}`)
})

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "check-design.mjs")

function gate(files) {
  const root = mkdtempSync(join(tmpdir(), "pattern-rules-"))
  try {
    for (const [rel, body] of Object.entries(files)) {
      const file = join(root, "src", rel)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, body)
    }
    const r = spawnSync(process.execPath, [SCRIPT, "--dir", join(root, "src")], { cwd: root, encoding: "utf8" })
    return { status: r.status, out: r.stdout + r.stderr }
  } finally {
    chmodSync(root, 0o700)
    rmSync(root, { recursive: true, force: true })
  }
}

test("the gate fails on a pattern rule, and a story is exempt", () => {
  const r = gate({ "app/(booking)/booking/_screens/Step.tsx": `export const S = () => <p>Check these before you continue</p>\n` })
  assert.equal(r.status, 1)
  assert.match(r.out, /Step\.tsx:1: the summary box/)
  const ok = gate({ "app/(booking)/booking/_screens/Step.stories.tsx": `export const S = () => <p>Check these before you continue</p>\n` })
  assert.doesNotMatch(ok.out, /summary box/)
})

test("a PATTERN_ALLOW entry whose file no longer fails its rule is stale and fails the gate", () => {
  const suffix = "components/blocks/StaleProbe.tsx"
  const dir = mkdtempSync(join(tmpdir(), "pattern-stale-"))
  PATTERN_ALLOW[suffix] = { "optional-label": "Nov 30 2026: a probe entry for this test" }
  try {
    const abs = join(dir, "StaleProbe.tsx")
    writeFileSync(abs, `export const P = () => <FormRow label="Check number" hint="Optional."><Input /></FormRow>\n`)
    const ctx = { problems: [], notes: [] }
    checkPatternRules(abs, { file: suffix, dirs: BLOCKS, fixture: false, name: "StaleProbe.tsx", zone: "app" }, ctx)
    checkStalePatternAllow(ctx)
    assert.match(ctx.problems.join(), /StaleProbe\.tsx: PATTERN_ALLOW entry for optional-label no longer matches a violation/)
  } finally {
    delete PATTERN_ALLOW[suffix]
    rmSync(dir, { recursive: true, force: true })
  }
})

test("the field tier: a raw size, an arbitrary size or a hex colour fails in blocks/field and the field screens; the admin roles pass; the retired field roles fail everywhere", () => {
  const FIELD_BLOCKS = ["components", "blocks", "field"]
  const FIELD_SCREENS = ["app", "(admin)", "admin", "_screens", "field"]
  assert.match(check(FIELD_BLOCKS, "Row.tsx", `export const R = () => <p className="text-lg">x</p>\n`).join(), /field-tier: .*text-lg/)
  assert.match(check(FIELD_SCREENS, "Day.tsx", `export const R = () => <p className="text-[17px]">x</p>\n`).join(), /field-tier: .*text-\[17px\]/)
  assert.match(check(FIELD_BLOCKS, "Row.tsx", `export const R = () => <p style={{ color: "#B45309" }}>x</p>\n`).join(), /field-tier: .*hex colour/)
  assert.deepEqual(check(FIELD_BLOCKS, "Row.tsx", `export const R = () => <p className="type-admin-body text-navy">x</p>\n`), [])
  assert.match(check(FIELD_BLOCKS, "Row.tsx", `export const R = () => <p className="type-field-body">x</p>\n`).join(), /field-roles: .*type-field-body/)
  assert.match(check(ADMIN, "Row.tsx", `export const R = () => <p className="type-field-body">x</p>\n`).join(), /field-roles: .*type-field-body/)
  assert.match(check(BLOCKS, "Chart.tsx", `export const R = () => <p className="type-field-body">x</p>\n`).join(), /field-roles/)
})
