import { chromium } from "playwright"
const b = await chromium.launch()
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
const URL = "http://localhost:6014/iframe.html?id=admin-walkthrough-clickable--laptop&viewMode=story&walkDevice=embedded"
await p.goto(URL); await p.waitForTimeout(8000)
const names = await p.evaluate(() => [...document.querySelectorAll("button,a")].filter((e) => /Open visit|Open customer|Mark complete|Retry|Send card link/.test(e.innerText)).map((e) => e.innerText.trim().replace(/\s+/g, " ") + "@" + Math.round(e.getBoundingClientRect().top)))
console.log(names)
for (const n of ["Open visit", "Open customer", "Mark complete", "Retry", "Send card link"]) {
  await p.goto(URL); await p.waitForTimeout(6000)
  const btn = p.locator("button, a").filter({ hasText: n }).filter({ visible: true }).first()
  if (!(await btn.count())) { console.log(n, "absent"); continue }
  const before = await p.evaluate(() => document.body.innerText.length + "|" + location.href + "|" + document.querySelectorAll("[role=dialog],[data-state=open]").length)
  await btn.scrollIntoViewIfNeeded(); await btn.click(); await p.waitForTimeout(2500)
  const after = await p.evaluate(() => document.body.innerText.length + "|" + location.href + "|" + document.querySelectorAll("[role=dialog],[data-state=open]").length)
  console.log(n, before === after ? "NOTHING" : "acts", before, "->", after)
}
await b.close()
