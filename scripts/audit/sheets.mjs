// Labelled contact sheets from raw/*/screens.json. node scripts/audit/sheets.mjs
import sharp from "sharp"
import fs from "node:fs"
import { OUT } from "./lib.mjs"

const raw = `${OUT}/raw`
const out = `${OUT}/sheets`
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
const load = (d) => (fs.existsSync(`${raw}/${d}/screens.json`) ? JSON.parse(fs.readFileSync(`${raw}/${d}/screens.json`)).filter((s) => s.image).map((s) => ({ ...s, dir: d })) : [])
const groups = [
  ["A-desktop", "desktop", load("A-desktop")],
  ["A-phone", "phone", load("A-phone")],
  ["B-phone", "phone", load("B-phone")],
  ["B-desktop", "desktop", load("B-desktop")],
  ["C-ryan-375", "phone", load("C-ryan-375")],
  ["C-tech-375", "phone", load("C-tech-375")],
  ["C-320", "phone", [...load("C-ryan-320"), ...load("C-tech-320")]],
  ["C-1440", "desktop", [...load("C-ryan-1440"), ...load("C-tech-1440")]],
]
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const label = (w, lines) => Buffer.from(`<svg width="${w}" height="${lines.length * 20 + 8}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/>${lines.map((l, i) => `<text x="6" y="${18 + i * 20}" font-family="Helvetica,Arial,sans-serif" font-size="${i ? 13 : 15}" font-weight="${i ? 400 : 700}" fill="#111">${esc(l).slice(0, Math.floor(w / (i ? 7 : 8.2)))}</text>`).join("")}</svg>`)
const index = ["# Contact sheets\n"]
for (const [name, kind, items] of groups) {
  if (!items.length) { index.push(`## ${name}\n\n(no screens captured)\n`); continue }
  const per = kind === "phone" ? 6 : 2
  const tw = kind === "phone" ? 420 : 1400
  const crop = 900
  let sheetNo = 0
  index.push(`## ${name}\n`)
  for (let i = 0; i < items.length; i += per) {
    sheetNo++
    const group = items.slice(i, i + per)
    const tiles = []
    for (const s of group) {
      const img = sharp(`${raw}/${s.dir}/${s.image}`)
      const meta = await img.metadata()
      const h = Math.min(meta.height, crop)
      const buf = await sharp(`${raw}/${s.dir}/${s.image}`).extract({ left: 0, top: 0, width: meta.width, height: h }).resize({ width: tw }).toBuffer({ resolveWithObject: true })
      const lab = label(tw, [`${String(s.n).padStart(3, "0")}  ${s.step}`, `${s.role} | ${s.width}px | ${s.dir}/${s.image.slice(0, 40)}`])
      tiles.push({ buf: buf.data, w: buf.info.width, h: buf.info.height, lab, lh: 48 })
    }
    const cols = kind === "phone" ? 3 : 1
    const rows = Math.ceil(tiles.length / cols)
    const th = Math.max(...tiles.map((t) => t.h)) + 48
    const gap = 10
    const W = cols * tw + (cols - 1) * gap
    const Hh = rows * th + (rows - 1) * gap
    const comps = []
    tiles.forEach((t, k) => {
      const c = k % cols, r = Math.floor(k / cols)
      comps.push({ input: t.lab, left: c * (tw + gap), top: r * (th + gap) })
      comps.push({ input: t.buf, left: c * (tw + gap), top: r * (th + gap) + 48 })
    })
    const file = `${name}-${String(sheetNo).padStart(2, "0")}.jpg`
    await sharp({ create: { width: W, height: Hh, channels: 3, background: "#bbbbbb" } }).composite(comps).jpeg({ quality: 80 }).toFile(`${out}/${file}`)
    index.push(`- \`${file}\`: ${group.map((s) => `${String(s.n).padStart(3, "0")} ${s.step}`).join("; ")}`)
  }
  index.push("")
}
fs.writeFileSync(`${out}/INDEX.md`, index.join("\n"))
console.log("sheets done")
