import { chromium } from "playwright"
const [out, w, h, ...ids] = process.argv.slice(2)
const b = await chromium.launch()
const p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage()
for (const id of ids) {
  await p.goto(`http://localhost:6014/iframe.html?id=${id}&viewMode=story`)
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}/${id}-${w}.png`, fullPage: true })
  const t = await p.evaluate(() => document.body.innerText)
  console.log("==", id, w, "\n", t.replace(/\n+/g, " | ").slice(0, 700))
}
await b.close()
