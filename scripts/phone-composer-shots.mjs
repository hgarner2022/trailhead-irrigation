// Proof screenshots of the phone Messages screens: node scripts/phone-composer-shots.mjs <outDir>
import { chromium } from "playwright"
const out = process.argv[2]
const BASE = "http://localhost:6017/iframe.html?viewMode=story&id=admin-tech-view-messages--"
const b = await chromium.launch()
async function open(w, id) {
  const p = await b.newPage({ viewport: { width: w, height: 740 } })
  await p.goto(BASE + id, { waitUntil: "domcontentloaded", timeout: 90000 })
  await p.waitForSelector('[data-slot="field-app"]', { timeout: 90000 })
  await p.waitForTimeout(1500)
  return p
}
const shot = (p, name) => p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 72 })
async function thread(w, id, name, text) {
  const p = await open(w, id)
  await p.waitForTimeout(800)
  await shot(p, `${name}-${w}-1-empty`)
  if (text) {
    await p.getByRole("textbox").fill(text)
    await p.waitForTimeout(300)
    await shot(p, `${name}-${w}-2-typed`)
    await p.getByRole("button", { name: "Send the text" }).click()
    await p.waitForTimeout(700)
    await shot(p, `${name}-${w}-3-sent`)
  }
  await p.close()
}
for (const w of [375, 320]) {
  let p = await open(w, "in-the-app-ryan"); await shot(p, `list-ryan-${w}`); await p.close()
  await thread(w, "in-the-app-thread-ryan", "thread-ryan-josh", "Yes, 5:30 works. Thank you.")
  await thread(w, "in-the-app-thread-tech", "thread-tech-nick", "Thanks, ring the bell when you get here.".slice(0, 40))
  if (w === 375) {
    p = await open(w, "in-the-app-tech"); await shot(p, `list-tech-${w}`); await p.close()
    await thread(w, "in-the-app-thread-andrea", "thread-andrea")
    await thread(w, "in-the-app-thread-not-delivered", "thread-not-delivered")
    await thread(w, "in-the-app-thread-pass", "thread-season-pass")
  }
}
await b.close()
