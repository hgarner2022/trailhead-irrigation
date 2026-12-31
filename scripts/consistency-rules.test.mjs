// Tests for the visual consistency rules (scripts/design-gate/consistency-rules.mjs): one corner, no arbitrary text size, type roles on the
// customer's screens, no office role there, and the count allow-list that only shrinks. Run with: npm run test:gate
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, chmodSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { CONSISTENCY_ALLOW, RULES, checkConsistencyRules, checkStaleConsistencyAllow, consistencyProblems, judge } from "./design-gate/consistency-rules.mjs"

const ADMIN = ["app", "(admin)", "admin", "_screens"]
const ACCOUNT = ["app", "(account)", "account", "_screens"]
const BOOKING = ["app", "(booking)", "booking", "_screens"]
const SITE = ["app", "(site)", "pricing"]
const BLOCKS = ["components", "blocks"]
const UI = ["components", "ui"]
const SECTIONS = ["components", "sections"]
const check = (dirs, name, text) => consistencyProblems([...dirs, name].join("/"), text, dirs)
const cls = (c) => `export const C = () => <div className="${c}" />\n`

test("corners: every corner class but rounded-lg, rounded-full, rounded-none and rounded-[inherit] fails, anywhere", () => {
  for (const c of ["rounded-md", "rounded-sm", "rounded-xs", "rounded-xl", "rounded-2xl", "rounded-3xl", "rounded-[4px]", "rounded-[28px]", "rounded"]) {
    for (const dirs of [UI, BLOCKS, SECTIONS, ADMIN, BOOKING, SITE]) assert.match(check(dirs, "Card.tsx", cls(`border ${c} p-4`)).join(), /corners: /, `${c} in ${dirs.join("/")}`)
  }
  for (const c of ["rounded-lg", "rounded-full", "rounded-none", "rounded-[inherit]", "rounded-t-lg rounded-b-none", "md:rounded-lg", "rounded-s-full"]) assert.deepEqual(check(UI, "card.tsx", cls(c)), [], c)
})

test("corners: a side or a variant in front does not hide the class, and a comment is not read", () => {
  assert.match(check(UI, "dialog.tsx", cls("rounded-t-xl rounded-b-none")).join(), /corner rounded-t-xl/)
  assert.match(check(BLOCKS, "Tabs.tsx", cls("md:rounded-md")).join(), /corner rounded-md/)
  assert.match(check(BLOCKS, "Tabs.tsx", cls("data-[state=on]:rounded-tl-sm")).join(), /corner rounded-tl-sm/)
  assert.deepEqual(check(BLOCKS, "Block.tsx", `// the block is rounded-md in the old design, a rounded corner\n${cls("rounded-lg")}`), [])
  assert.deepEqual(check(BLOCKS, "Block.tsx", cls("my-rounded-md unrounded-sm")), [])
})

test("text-px: an arbitrary text size fails outside the admin group (which has its own rule); a Tailwind size and a role pass", () => {
  assert.match(check(BLOCKS, "PassCard.tsx", cls("text-[11px] uppercase")).join(), /text-px: .*text-\[11px\]/)
  assert.match(check(SECTIONS, "Map.tsx", cls("text-[10px]")).join(), /text-px/)
  assert.match(check(BOOKING, "Step.tsx", cls("md:text-[0.8rem]")).join(), /text-px/)
  assert.deepEqual(check(SECTIONS, "Map.tsx", cls("type-site-fine")), [])
  assert.deepEqual(check(ADMIN, "Grid.tsx", cls("text-[11px]")), [])
  // a colour or a length in brackets is not a size
  assert.deepEqual(check(BLOCKS, "Card.tsx", cls("text-[var(--ink)] size-[var(--icon)]")), [])
})

test("customer-raw-size: a raw text size fails in the customer's route groups only", () => {
  for (const dirs of [ACCOUNT, BOOKING, ["app", "(checkout)", "pay", "_screens"]]) assert.match(check(dirs, "Screen.tsx", cls("text-sm text-muted-foreground")).join(), /customer-raw-size: .*text-sm/)
  assert.match(check(ACCOUNT, "Screen.tsx", cls("sm:text-2xl")).join(), /customer-raw-size/)
  assert.deepEqual(check(ACCOUNT, "Screen.tsx", cls("type-meta text-muted-foreground text-navy text-center")), [])
  assert.deepEqual(check(SITE, "page.tsx", cls("type-site-small")), [])
  assert.deepEqual(check(ADMIN, "Screen.tsx", cls("type-ui-small")), [])
})

test("typed-size: a pixel or rem size typed in a class fails; the scale, a token and a size worked out from the screen pass", () => {
  for (const c of ["w-[13px]", "mt-[0.3rem]", "-top-[3px]", "sm:gap-[18px]", "tracking-[0.08em]", "max-w-[19rem]"]) assert.match(check(BLOCKS, "Card.tsx", cls(c)).join(), /typed-size: /, c)
  for (const c of ["w-3 mt-1.5 -top-1 gap-4", "h-(--control)", "max-h-[calc(100dvh-2rem)]", "pb-[max(1rem,env(safe-area-inset-bottom))]", "bottom-[var(--bar)]"]) assert.deepEqual(check(BLOCKS, "Card.tsx", cls(c)), [], c)
  assert.deepEqual(check(UI, "table.tsx", cls("w-[13px]")), [])
})

test("hand-stack: space-y-* fails outside ui/, a Stack passes", () => {
  for (const dirs of [ACCOUNT, ADMIN, BLOCKS, SECTIONS]) assert.match(check(dirs, "Screen.tsx", cls("space-y-6")).join(), /hand-stack: .*Stack/)
  assert.deepEqual(check(ACCOUNT, "Screen.tsx", 'export const C = () => <Stack gap="lg" />\n'), [])
  assert.deepEqual(check(UI, "grid.tsx", cls("space-y-6")), [])
})

test("customer-office-roles: type-admin-* fails on a customer screen and in a customer block, never in the admin or a shared block", () => {
  assert.match(check(ACCOUNT, "VisitScreen.tsx", cls("type-admin-meta")).join(), /customer-office-roles: .*type-admin-meta/)
  assert.match(check(BLOCKS, "VisitPage.tsx", cls("type-admin-card sm:type-heading")).join(), /customer-office-roles: .*type-admin-card/)
  assert.match(check(BLOCKS, "InvoiceBanner.tsx", cls("type-admin-body")).join(), /customer-office-roles/)
  assert.deepEqual(check(BLOCKS, "SummaryBand.tsx", cls("type-admin-meta")), [])
  assert.deepEqual(check(ADMIN, "JobScreen.tsx", cls("type-admin-meta")), [])
  assert.deepEqual(check(ACCOUNT, "VisitScreen.tsx", cls("type-meta")), [])
})

test("the allow-list is a count that only shrinks", () => {
  const two = ["a.tsx:1: corner rounded-md", "a.tsx:2: corner rounded-sm"]
  assert.deepEqual(judge("a.tsx", "corners", two, 2), [])
  assert.deepEqual(judge("a.tsx", "corners", [], 0), [])
  // not listed: every one is a problem
  assert.deepEqual(judge("a.tsx", "corners", two, 0), two)
  // one more than allowed: fails, and says the list does not grow
  assert.match(judge("a.tsx", "corners", [...two, "a.tsx:3: corner rounded-xl"], 2)[0], /3 found, 2 allowed .*only shrinks/)
  // one fewer: fails until the number is lowered
  assert.match(judge("a.tsx", "corners", two.slice(0, 1), 2).join(), /1 found, CONSISTENCY_ALLOW says 2; lower it to 1/)
  assert.match(judge("a.tsx", "corners", [], 2).join(), /delete the entry/)
})

test("every allow-list entry names a file that exists, a known rule and a count above zero", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..")
  for (const [rel, rules] of Object.entries(CONSISTENCY_ALLOW)) {
    assert.ok(existsSync(join(root, rel)), `${rel} is gone`)
    for (const [rule, n] of Object.entries(rules)) {
      assert.ok(RULES.includes(rule), `${rel}: unknown rule ${rule}`)
      assert.ok(Number.isInteger(n) && n > 0, `${rel}: ${rule} must be a whole number above zero`)
    }
  }
})

test("a file checked against its own allowance: equal passes, more fails, fewer fails, and a listed file that is gone fails", () => {
  const dir = mkdtempSync(join(tmpdir(), "consistency-"))
  try {
    const abs = join(dir, "Probe.tsx")
    const info = { file: "src/components/blocks/Probe.tsx", dirs: BLOCKS, fixture: false, name: "Probe.tsx", zone: "app", marketing: false }
    const runWith = (text, allow) => {
      writeFileSync(abs, text)
      const ctx = { problems: [], notes: [] }
      checkConsistencyRules(abs, info, ctx, { allow })
      return ctx.problems
    }
    assert.deepEqual(runWith(cls("rounded-md"), { [info.file]: { corners: 1 } }), [])
    assert.match(runWith(cls("rounded-md rounded-tl-sm"), { [info.file]: { corners: 1 } }).join(), /2 found, 1 allowed/)
    assert.match(runWith(cls("rounded-lg"), { [info.file]: { corners: 1 } }).join(), /delete the entry/)
    assert.match(runWith(cls("rounded-md"), {}).join(), /Probe\.tsx:1: corner rounded-md/)
    // a story and a test are exempt
    const ctx = { problems: [], notes: [] }
    checkConsistencyRules(abs, { ...info, fixture: true }, ctx, { allow: {} })
    assert.deepEqual(ctx.problems, [])
    const stale = { problems: [], notes: [] }
    checkStaleConsistencyAllow(stale, { allow: { "src/components/blocks/NoSuchFileAnywhere.tsx": { corners: 1 } } })
    assert.match(stale.problems.join(), /NoSuchFileAnywhere\.tsx: CONSISTENCY_ALLOW names a file that is gone/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "check-design.mjs")

function gate(files) {
  const root = mkdtempSync(join(tmpdir(), "consistency-gate-"))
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

test("a test's fake tree is not held to the real list's counts: a clean file at a listed path passes there", () => {
  const listed = Object.keys(CONSISTENCY_ALLOW).find((f) => f.startsWith("src/components/blocks/") && CONSISTENCY_ALLOW[f].corners)
  const r = gate({ [listed.replace(/^src\//, "")]: cls("rounded-lg") })
  assert.doesNotMatch(r.out, /CONSISTENCY_ALLOW says/)
})

test("the gate fails on each rule in a real walk, the website's pages included, and a story is exempt", () => {
  const r = gate({
    "app/(site)/pricing/page.tsx": cls("rounded-md"),
    "components/sections/AreaMap.tsx": cls("text-[10px]"),
    "app/(account)/account/_screens/Probe.tsx": cls("text-sm type-admin-meta"),
  })
  assert.equal(r.status, 1)
  assert.match(r.out, /pricing\/page\.tsx:1: corner rounded-md/)
  assert.match(r.out, /AreaMap\.tsx:1: arbitrary text size text-\[10px\]/)
  assert.match(r.out, /Probe\.tsx:1: raw size text-sm on a customer screen/)
  assert.match(r.out, /Probe\.tsx:1: office role type-admin-meta on a customer screen/)
  const ok = gate({ "components/sections/AreaMap.stories.tsx": cls("rounded-md text-[10px]") })
  assert.doesNotMatch(ok.out, /corner rounded-md|arbitrary text size/)
})

test("site-display-size: every text size is a role on the website (sections and the (site) pages), and only there", () => {
  for (const dirs of [SITE, SECTIONS]) {
    assert.match(check(dirs, "Thing.tsx", cls("font-display text-3xl font-bold")).join(), /site-display-size: .*text-3xl/)
    assert.match(check(dirs, "Thing.tsx", cls("text-2xl md:text-4xl")).join(), /site-display-size/)
    assert.match(check(dirs, "Thing.tsx", cls("text-sm")).join(), /site-display-size: .*text-sm/)
    assert.doesNotMatch(check(dirs, "Thing.tsx", cls("type-site-heading text-navy type-site-small type-site-xl")).join(), /site-display-size/)
  }
  for (const dirs of [ADMIN, BLOCKS, UI]) assert.match(check(dirs, "Thing.tsx", cls("text-sm")).join(), /site-display-size/)
})

test("raw-button: a hand-made <button> fails everywhere but components/ui", () => {
  const raw = `export const C = () => <button type="button">Go</button>\n`
  for (const dirs of [ADMIN, ACCOUNT, BLOCKS, SECTIONS, SITE]) assert.match(check(dirs, "Thing.tsx", raw).join(), /raw-button/)
  assert.doesNotMatch(check(UI, "button.tsx", raw).join(), /raw-button/)
  assert.doesNotMatch(check(BLOCKS, "Thing.tsx", `export const C = () => <Button>Go</Button>\n`).join(), /raw-button/)
})

test("hand-grid: columns typed by hand fail everywhere but components/ui", () => {
  for (const dirs of [ADMIN, ACCOUNT, BLOCKS, SECTIONS, SITE]) {
    assert.match(check(dirs, "Thing.tsx", cls("grid grid-cols-2 gap-4")).join(), /hand-grid: .*grid-cols-2/)
    assert.match(check(dirs, "Thing.tsx", cls("grid lg:grid-cols-[1.1fr_0.9fr]")).join(), /hand-grid/)
  }
  assert.doesNotMatch(check(UI, "grid.tsx", cls("grid grid-cols-2")).join(), /hand-grid/)
  assert.doesNotMatch(check(BLOCKS, "Thing.tsx", `export const C = () => <Grid cols={{ base: 2 }} gap="md" />\n`).join(), /hand-grid/)
})

test("typed-touch-height: min-h-11 and min-h-12 are the control tokens, everywhere", () => {
  for (const dirs of [ADMIN, ACCOUNT, BLOCKS, UI]) {
    assert.match(check(dirs, "Thing.tsx", cls("flex min-h-11 items-center")).join(), /typed-touch-height: .*min-h-11/)
    assert.match(check(dirs, "Thing.tsx", cls("max-md:min-h-12")).join(), /typed-touch-height/)
    assert.doesNotMatch(check(dirs, "Thing.tsx", cls("min-h-(--control-touch) min-h-110")).join(), /typed-touch-height/)
  }
})
