// Which prototype stories OUTSIDE the field app still show a customer a span of hours (Dec 3 2026): node scripts/field-range-sweep.mjs <baseUrl> <titleRegex>
import { chromium } from "playwright"
const [base = "http://localhost:6011", pattern = "Customer|Walkthrough|Booking|Account|Checkout|Season pass|Pay"] = process.argv.slice(2)
const index = await (await fetch(`${base}/index.json`)).json()
const ids = Object.values(index.entries).filter((e) => e.type === "story" && new RegExp(pattern, "i").test(e.title) && !/tech view/i.test(e.title)).map((e) => ({ id: e.id, title: e.title }))
const RANGE = /\b(between \d{1,2}(:\d\d)? ?(am|pm)? ?(and|to)|\d{1,2}(:\d\d)? ?(am|pm)? ?(to|-|–) ?\d{1,2}(:\d\d)? ?(am|pm))\b/i
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 420, height: 900 } })
console.log(`checking ${ids.length} stories`)
for (const { id, title } of ids) {
  await p.goto(`${base}/iframe.html?id=${id}&viewMode=story`).catch(() => {})
  await p.waitForTimeout(600)
  const text = await p.locator("body").innerText({ timeout: 3000 }).catch(() => "")
  const m = text.match(RANGE)
  if (m) console.log(`RANGE ${id} | ${title} | ${text.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, " ")}`)
}
console.log("SWEEP END")
await b.close()
