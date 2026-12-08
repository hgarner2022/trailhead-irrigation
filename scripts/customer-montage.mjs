// Lays the press-through screenshots side by side so several can be read at once, and converts them to JPEG for the review folder:
//   node scripts/customer-montage.mjs <dir> <outDir> <perSheet> <width> [from] [to]
import sharp from "sharp"
import fs from "node:fs"

const [dir, out, per = "4", width = "400", from = "1", to = "999"] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".png") || f.endsWith(".jpg")).sort().filter((f) => +f.slice(0, 3) >= +from && +f.slice(0, 3) <= +to)
const w = Number(width)
for (let i = 0; i < files.length; i += Number(per)) {
  const group = files.slice(i, i + Number(per))
  const tiles = await Promise.all(group.map(async (f) => sharp(`${dir}/${f}`).resize({ width: w }).toBuffer({ resolveWithObject: true })))
  const h = Math.max(...tiles.map((t) => t.info.height))
  const gap = 8
  const canvas = sharp({ create: { width: tiles.length * w + (tiles.length - 1) * gap, height: h, channels: 3, background: "#cccccc" } })
  await canvas.composite(tiles.map((t, k) => ({ input: t.data, left: k * (w + gap), top: 0 }))).jpeg({ quality: 80 }).toFile(`${out}/sheet-${group[0].slice(0, 3)}-${group[group.length - 1].slice(0, 3)}.jpg`)
  console.log(group.map((f) => f.replace(".png", "")).join("  |  "))
}
