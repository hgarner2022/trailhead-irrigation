// Viewport screenshot scrolled to the bottom of the page and of each scroll container, to see what sits under a pinned bar.
import { chromium } from "playwright"
const [out, ...ids] = process.argv.slice(2)
const b = await chromium.launch()
for (const w of [375, 768, 1024]) {
  const p = await (await b.newContext({ viewport: { width: w, height: 800 } })).newPage()
  for (const id of ids) {
    await p.goto(`http://localhost:6014/iframe.html?id=${id}&viewMode=story`)
    await p.waitForTimeout(6000)
    await p.evaluate(() => { window.scrollTo(0, 1e6); for (const e of document.querySelectorAll("*")) if (e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6 })
    await p.waitForTimeout(500)
    await p.screenshot({ path: `${out}/${id}-bottom-${w}.png` })
  }
}
await b.close()
