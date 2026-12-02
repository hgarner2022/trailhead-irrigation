// Screenshots of Storybook stories at 375x812 for the field build review: node scripts/field-shot.mjs <outDir> <storyId>[@click:Name,...] ...
import { chromium } from "playwright"
import fs from "node:fs"
const [out, ...ids] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 })
for (const spec of ids) {
  const [id, steps] = spec.split("@")
  await p.goto(`http://localhost:6081/iframe.html?id=${id}&viewMode=story`)
  await p.waitForSelector("#storybook-root h1, #storybook-root nav, #storybook-root [data-slot]", { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1500)
  for (const step of (steps ?? "").split("|").filter(Boolean)) {
    await p.locator(`button:text-is("${step}"), [role=radio]:has-text("${step}"), [role=menuitem]:text-is("${step}")`).last().click()
    await p.waitForTimeout(600)
  }
  await p.screenshot({ path: `${out}/${id.replace("admin-tech-view-", "")}${steps ? "-" + steps.replace(/[^a-z0-9]+/gi, "_") : ""}.png` })
}
await b.close()
