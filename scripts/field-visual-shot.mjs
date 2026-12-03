// Screenshots for the field visual pass: node scripts/field-visual-shot.mjs <outDir> <prefix> <storyId>[@Step|Step] ...   (PORT=6095, SIZES="375x812,414x896", FULL=1 for a full page)
import { chromium } from "playwright"
import fs from "node:fs"
const [out, prefix, ...ids] = process.argv.slice(2)
const port = process.env.PORT ?? "6095"
const sizes = (process.env.SIZES ?? "375x812,414x896").split(",").map((s) => s.split("x").map(Number))
fs.mkdirSync(out, { recursive: true })
const b = await chromium.launch()
for (const [width, height] of sizes) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 })
  for (const spec of ids) {
    const [id, steps] = spec.split("@")
    await p.goto(`http://localhost:${port}/iframe.html?id=${id}&viewMode=story`)
    await p.waitForSelector("#storybook-root h1, #storybook-root nav, #storybook-root [data-slot]", { timeout: 30000 }).catch(() => {})
    await p.waitForTimeout(Number(process.env.WAIT ?? 2200))
    for (const step of (steps ?? "").split("|").filter(Boolean)) {
      await p.locator(`button:text-is("${step}"), [role=radio]:has-text("${step}"), [role=menuitem]:text-is("${step}"), a:text-is("${step}")`).last().click()
      await p.waitForTimeout(700)
    }
    const name = id.replace("admin-tech-view-", "") + (steps ? "-" + steps.replace(/[^a-z0-9]+/gi, "_") : "")
    await p.screenshot({ path: `${out}/${prefix}-${name}-${width}.png`, fullPage: Boolean(process.env.FULL) })
  }
  await p.close()
}
await b.close()
