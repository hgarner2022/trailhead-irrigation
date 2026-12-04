// Round 5: the menu items. The press pass presses a menu's button (it opens); this opens each menu on a screen and presses every item in it.
import { chromium } from "playwright"
import fs from "node:fs"
import { A_URL, aScreens } from "./r5-screens.mjs"
const BASE = process.env.BASE ?? "http://localhost:6015"
const b = await chromium.launch()
const page = await (await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage()
const sleep = (ms) => page.waitForTimeout(ms)
const only = process.env.ONLY ? process.env.ONLY.split("|") : null
const state = () => page.evaluate(() => ({ t: document.body.innerText.length + ":" + document.body.innerText.slice(0, 3000), d: document.querySelectorAll("[role=dialog]").length, h: location.href, sc: document.querySelectorAll("*").length }))
const out = []
let downloads = 0
page.on("download", () => downloads++)
for (const sc of aScreens(page)) {
  if (only && !only.includes(sc.name)) continue
  await page.goto(A_URL(BASE)); await sleep(3200); try { await sc.go() } catch { continue }
  await sleep(1500)
  const triggers = await page.locator("[aria-haspopup=menu]:not([aria-label^=Account])").count()
  for (let t = 0; t < triggers; t++) {
    const open = async () => { await page.locator("[aria-haspopup=menu]:not([aria-label^=Account])").nth(t).click(); await sleep(700) }
    try { await open() } catch { out.push({ screen: sc.name, menu: t, item: "(menu would not open)", result: "not clickable" }); continue }
    const items = await page.locator("[role=menuitem]").allInnerTexts()
    await page.keyboard.press("Escape")
    for (let i = 0; i < items.length; i++) {
      await page.goto(A_URL(BASE)); await sleep(3000); await sc.go(); await sleep(1500)
      try { await open() } catch { out.push({ screen: sc.name, menu: t, item: items[i], result: "menu would not open" }); continue }
      const before = await state(); const d0 = downloads
      const label = items[i].replace(/\s+/g, " ").trim()
      try { await page.locator("[role=menuitem]").nth(i).click({ timeout: 3000 }) } catch { out.push({ screen: sc.name, menu: t, item: label, result: "not clickable" }); continue }
      await sleep(1500)
      const after = await state()
      const acts = downloads > d0 || before.t !== after.t || before.d !== after.d || before.h !== after.h || before.sc !== after.sc
      out.push({ screen: sc.name, menu: t, item: label, result: acts ? "acts" : "NOTHING" })
      console.log(acts ? "ok  " : "DEAD", sc.name, "|", label)
    }
  }
}
fs.mkdirSync("docs/review/2026-12-04-round5/raw", { recursive: true })
fs.writeFileSync(`docs/review/2026-12-04-round5/raw/A-menus${only ? "-part" : ""}.json`, JSON.stringify(out, null, 1))
console.log("menu items pressed", out.length, "dead", out.filter((o) => o.result === "NOTHING").length)
await b.close()
