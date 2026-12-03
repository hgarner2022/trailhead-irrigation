// Builds docs/review/2026-12-02-press-through/README.md from the six results.json files and the complaints table (judged by looking at the screenshots).
import fs from "node:fs"
const dir = "docs/review/2026-12-02-press-through"
const runs = ["ryan-375", "ryan-1440", "tech-375", "tech-1440", "ryan-320", "tech-320"]
let pass = 0, fail = 0, na = 0
let md = `# Press-through record, Dec 2 2026\n\nPlaywright pressed through the team phone app in Storybook (\`node scripts/field-press-through.mjs <ryan|tech> <width> <height>\`), one screenshot per step. Ryan and the tech, at 375x812 and 1440x900 (the app is a centred phone frame at 1440), and again at 320x640. Nothing was edited between steps; a step is PASS when the thing pressed did what the design says. N/A is a step the role does not have (a tech has no Jobs tab, no people control). Data is the office sample world; nothing is sent.\n\n`
for (const r of runs) {
  const p = `${dir}/${r}/results.json`
  if (!fs.existsSync(p)) { md += `## ${r}\n\nNOT RUN\n\n`; fail++; continue }
  const { results } = JSON.parse(fs.readFileSync(p, "utf8"))
  md += `## ${r}\n\n| # | Step | Pressed | Seen | Result | Screenshot |\n|---|---|---|---|---|---|\n`
  for (const s of results) {
    const na_ = /^N\/A/.test(s.seen)
    if (s.result === "FAIL") fail++; else if (na_) na++; else pass++
    md += `| ${s.n} | ${s.name} | ${s.pressed} | ${s.seen.replace(/\|/g, "/")} | ${s.result === "FAIL" ? "FAIL" : na_ ? "N/A" : "PASS"} | [${s.file}](${r}/${s.file}) |\n`
  }
  md += "\n"
}
const extra = fs.existsSync(`${dir}/complaints.md`) ? fs.readFileSync(`${dir}/complaints.md`, "utf8") : ""
md += extra
md += `\n## Totals\n\nSteps: ${pass} PASS, ${fail} FAIL, ${na} N/A.\n`
fs.writeFileSync(`${dir}/README.md`, md)
console.log({ pass, fail, na })
