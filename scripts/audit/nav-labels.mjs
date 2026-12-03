// Records the nav labels in order for A desktop, A phone (tab bar and the More sheet) and C (both roles). Writes raw/<group>/nav.json.
import { chromium } from "playwright"
import fs from "node:fs"
import { OUT, storyUrl } from "./lib.mjs"
const b = await chromium.launch()
const w = (g, o) => { fs.mkdirSync(`${OUT}/raw/${g}`, { recursive: true }); fs.writeFileSync(`${OUT}/raw/${g}/nav.json`, JSON.stringify(o)) }
let p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(storyUrl("admin-walkthrough-clickable--laptop", "&walkDevice=embedded")); await p.waitForTimeout(2500)
w("A-desktop", { sidebar: await p.$$eval("[data-slot=sidebar-menu-button]", (e) => e.map((x) => x.innerText.replace(/\s+/g, " ").trim())) })
p = await b.newPage({ viewport: { width: 375, height: 812 } })
await p.goto(storyUrl("admin-walkthrough-clickable--laptop", "&walkDevice=embedded")); await p.waitForTimeout(2500)
await p.waitForSelector("[data-slot=field-tabbar]", { timeout: 90000 }).catch(() => {})
const bar = await p.$$eval("[data-slot=field-tabbar] button, [data-slot=admin-tabbar] a, [data-slot=admin-tabbar] button", (e) => e.map((x) => x.innerText.replace(/\s+/g, " ").trim()))
await p.getByRole("button", { name: "More" }).first().click().catch(() => {}); await p.waitForTimeout(700)
const more = await p.$$eval("[role=dialog] a, [role=dialog] button", (e) => e.map((x) => x.innerText.replace(/\s+/g, " ").trim()).filter(Boolean))
w("A-phone", { tabBar: bar, moreSheet: more })
for (const role of ["ryan", "tech"]) {
  p = await b.newPage({ viewport: { width: 375, height: 812 } })
  await p.goto(storyUrl(role === "ryan" ? "admin-tech-view-app--home" : "admin-tech-view-app--bar-for-a-tech")); await p.waitForSelector("[data-slot=field-tabbar]", { timeout: 90000 }); await p.waitForTimeout(1500)
  const tabs = await p.$$eval('[data-slot="field-tabbar"] button', (e) => e.map((x) => x.innerText.replace(/\s+/g, " ").trim()))
  await p.getByRole("button", { name: "More" }).click().catch(() => {}); await p.waitForTimeout(600)
  const more2 = await p.$$eval("[role=dialog] a, [role=dialog] button", (e) => e.map((x) => x.innerText.replace(/\s+/g, " ").trim()).filter(Boolean))
  w(`C-${role}-375`, { tabBar: tabs, moreSheet: more2 })
}
await b.close()
