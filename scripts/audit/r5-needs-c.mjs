// Presses each Needs action button on the team app's list (admin and tech stories).
import { chromium } from "playwright"
const BASE = process.env.BASE ?? "http://localhost:6015"
const b = await chromium.launch()
const story = process.argv[2] ?? "admin-tech-view-app--needs-action-for-an-admin"
const first = await (await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true })).newPage()
await first.goto(`${BASE}/iframe.html?id=${story}&viewMode=story`); await first.waitForTimeout(3500)
const btns = await first.locator("[data-slot=attention-action]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))
console.log(story, "buttons:", btns)
await first.context().close()
for (const [i, label] of btns.entries()) {
  const page = await (await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true })).newPage()
  await page.goto(`${BASE}/iframe.html?id=${story}&viewMode=story`); await page.waitForTimeout(3500)
  const snap = () => page.evaluate(() => ({ rows: document.querySelectorAll("[data-slot=needs-attention] li:not([data-dismissed])").length, dlg: [...document.querySelectorAll("[role=dialog]")].map((d) => d.innerText.replace(/\s+/g, " ").slice(0, 60)), h: [...document.querySelectorAll("h1,h2")].map((h) => h.innerText).filter(Boolean).slice(0, 2).join("/"), toast: document.querySelector("[data-slot=toast],[data-slot=undo-toast]")?.innerText?.replace(/\s+/g, " ") ?? "" }))
  const before = await snap()
  await page.locator("[data-slot=attention-action]").nth(i).click(); await page.waitForTimeout(1500)
  console.log(label.slice(0, 40), JSON.stringify({ before, after: await snap() }))
  await page.context().close()
}
await b.close()
