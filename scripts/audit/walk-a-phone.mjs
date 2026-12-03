// Prototype A at phone width (Dec 3 2026, round 3): there is no phone office any more. The office walk at 375 is the team app, as Ryan (admin) and as the tech, on Home.
// Captures Home, each tab, and counts the tab bars on screen (the expected number is one). node scripts/audit/walk-a-phone.mjs   (BASE, OUT as in lib.mjs)
import { chromium } from "playwright"
import { OUT, storyUrl, newCollector, watchErrors } from "./lib.mjs"

const dir = `${OUT}/raw/A-phone`
const col = newCollector("A", dir)
const STORY = "admin-walkthrough-clickable--laptop"
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, hasTouch: true })
const page = await ctx.newPage()
watchErrors(page)
const sleep = (ms) => page.waitForTimeout(ms)
const bars = () => page.evaluate(() => ({ field: document.querySelectorAll('[data-slot="field-tabbar"]').length, admin: document.querySelectorAll('[data-slot="admin-tabbar"]').length, ryanYourOwn: /your own visits/i.test(document.body.innerText) }))
const log = []
for (const [who, url] of [["Ryan (admin)", storyUrl(STORY, "&walkDevice=embedded")], ["Tech (Aaron)", storyUrl("admin-walkthrough-who-are-you--tech-two", "&walkDevice=embedded")]]) {
  await page.goto(url); await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear() } catch {} }); await page.goto(url); await page.waitForSelector('[data-slot="field-tabbar"], [data-slot="admin-tabbar"]', { timeout: 60000 }).catch(() => undefined); await sleep(2500)
  const b0 = await bars(); log.push({ who, screen: "Home", ...b0 })
  await col.capture(page, { role: who, width: 375, step: "Home", story: STORY, phone: true })
  for (const t of ["Schedule", "Search", "Messages"]) {
    try { await page.locator('[data-slot="field-tabbar"] button', { hasText: t }).first().click({ timeout: 4000 }); await sleep(900) } catch (e) { console.log("tab failed", t); continue }
    log.push({ who, screen: t, ...(await bars()) })
    await col.capture(page, { role: who, width: 375, step: t, story: STORY, phone: true })
  }
}
import fs from "node:fs"
fs.writeFileSync(`${dir}/screens.json`, JSON.stringify(col.screens, null, 1))
fs.writeFileSync(`${dir}/bars.json`, JSON.stringify(log, null, 1))
console.log(JSON.stringify(log))
await browser.close()
