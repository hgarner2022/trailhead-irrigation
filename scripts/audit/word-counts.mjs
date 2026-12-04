import fs from "node:fs"
const words = { "Any time": /Any time/, "Mark done / Done (team+office)": /\b(Mark done|Not done|Undo done)\b/, "Delete job": /Delete job/, "truck/Truck": /\btruck\b/i, "window wording": /between \d|text you the time|two-hour window/i, "@andrea-d": /@andrea-d/, "Paid by Andrea": /Paid by Andrea/, "your repair (blowout/turn-on lines)": /(fall blowout|turn-on)[^\n]*your repair|your repair[^\n]*(fall blowout|turn-on)/i, "INV-2026-0001": /INV-2026-0001/, "Not billed yet": /Not billed yet/, "Skip a visit": /Skip a visit/ }
for (const dir of process.argv.slice(2)) {
  const root = `${dir}/raw`
  const out = {}
  for (const g of fs.readdirSync(root)) {
    if (!fs.existsSync(`${root}/${g}/screens.json`)) continue
    const files = fs.readdirSync(`${root}/${g}`).filter((f) => f.endsWith(".txt"))
    for (const [k, re] of Object.entries(words)) { out[k] ??= {}; out[k][g] = files.filter((f) => re.test(fs.readFileSync(`${root}/${g}/${f}`, "utf8"))).length }
  }
  console.log(dir); console.log(JSON.stringify(out))
}
