// Opens every dialog and sheet of the phone app at 320 and 375 and measures it: node scripts/phone-sheet-audit.mjs [out.json]
// A sheet passes when its left >= 0, its right <= the viewport, it is no wider than the 430 px frame and it is anchored to the bottom (not vertically centred).
import { chromium } from "playwright"
import { writeFileSync } from "node:fs"
const BASE = `http://localhost:${process.env.PORT ?? 6017}/iframe.html?viewMode=story&id=`
// [label, story id, presses (button names or "role:name" ...), selector of what opens]
const CASES = [
  ["Create (+)", "admin-tech-view-app--quick-create", []],
  ["New job", "admin-tech-view-app--book-a-job", []],
  ["New quote", "admin-tech-view-app--send-a-quote", []],
  ["New customer", "admin-tech-view-app--quick-create", ["New customer"]],
  ["Send the card link", "admin-tech-view-app--needs-action-send-card-link", []],
  ["Not complete", "admin-tech-view-at-the-visit--not-done", []],
  ["Move the visit", "admin-tech-view-finish-a-visit--move-the-visit", []],
  ["Edit property", "admin-tech-view-at-the-visit--at-the-visit", ["Edit property"]] // the control is Ryan's (canReassign); no story opens it for an admin without playing a move first: not measured in the Dec 4 messages-finish pass,
  ["More (frame)", "admin-tech-view-app--more-for-an-admin", []],
  ["People", "admin-tech-view-app--ryan-schedule", ["People: Everyone"]],
  ["More on a thread", "admin-tech-view-messages--thread", ["More"]],
]
const pick = process.env.CASES ? process.env.CASES.split('|') : null
const out = []
const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : [320, 375]
const b = await chromium.launch()
for (const width of only) {
  for (const [label, id, presses] of CASES.filter(([l]) => !pick || pick.includes(l))) {
    const p = await b.newPage({ viewport: { width, height: 760 } })
    let row = { label, width, found: false }
    try {
      await p.goto(BASE + id, { timeout: 45000, waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1500)
      if (!presses.length) await p.waitForSelector('[role="dialog"], [data-slot="field-sheet"], [data-slot="sheet-content"]', { timeout: 25000 }).catch(() => {})
      for (const name of presses) { await p.getByRole("button", { name }).first().click({ timeout: 10000 }); await p.waitForTimeout(600) }
      row = { ...row, ...(await p.evaluate(() => {
        const els = [...document.querySelectorAll('[role="dialog"], [data-slot="field-sheet"], [data-slot="sheet-content"], [data-slot="dialog-content"], [data-radix-popper-content-wrapper] > *')]
        const el = els.map((e) => ({ e, r: e.getBoundingClientRect() })).filter((x) => x.r.width > 0).sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height)[0]
        if (!el) return { found: false }
        const { left, right, top, bottom, width } = el.r
        const vw = innerWidth, vh = innerHeight
        return { found: true, tag: el.e.getAttribute("data-slot") ?? el.e.getAttribute("role"), left: Math.round(left), right: Math.round(right), width: Math.round(width), bottomGap: Math.round(vh - bottom), topGap: Math.round(top), vw, ok: left >= 0 && right <= vw + 0.5 && width <= 430.5 && vh - bottom <= 2 }
      })) }
    } catch (e) { row.error = String(e).split("\n")[0] }
    out.push(row)
    console.log(JSON.stringify(row))
    await p.close()
  }
}
await b.close()
console.table(out.map(({ label, width, found, tag, left, right, bottomGap, ok, error }) => ({ label, width, found, tag, left, right, bottomGap, ok, error })))
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 1))
