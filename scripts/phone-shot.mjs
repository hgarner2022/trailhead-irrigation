// Screenshots of one story at a phone width: node scripts/phone-shot.mjs <story-id> <width> <out.jpg> [clickName ...]
import { chromium } from "playwright"
const [id, width, out, ...clicks] = process.argv.slice(2)
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: Number(width), height: 760 } })
await p.goto(`http://localhost:6017/iframe.html?id=${id}&viewMode=story`)
await p.waitForSelector("#storybook-root > *, #root > *", { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(3500)
for (const c of clicks) {
  if (c.startsWith("type:")) await p.keyboard.type(c.slice(5))
  else { await p.getByRole("button", { name: c }).first().click(); await p.waitForTimeout(500) }
}
await p.screenshot({ path: out, type: "jpeg", quality: 70 })
await b.close()
