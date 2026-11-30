// Rewrites the price lines of public/pricing.md and public/llms.txt from src/lib/catalogue/published.ts, the module the pages render their
// prices from. Run it after a default price changes in code:
//   npm run sync-pricing          writes the files
//   npm run sync-pricing -- --check   only reports drift (exit 1), as the unit test does
// It reads the defaults (SERVICE_LIST and src/lib/season-pass.ts), never the database: the files are committed, and published.test.ts holds
// them to the same module. The pages themselves read the live rows Settings edits.
import { readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { DEFAULT_PRICES } from "../src/lib/catalogue/prices"
import { applyManaged, driftOf, llmsLines, pricingMdLines, type ManagedLine } from "../src/lib/catalogue/published"

const FILES: { path: string; lines: ManagedLine[] }[] = [
  { path: "../public/pricing.md", lines: pricingMdLines(DEFAULT_PRICES) },
  { path: "../public/llms.txt", lines: llmsLines(DEFAULT_PRICES) },
]

const check = process.argv.includes("--check")
let drifted = false
for (const { path, lines } of FILES) {
  const file = fileURLToPath(new URL(path, import.meta.url))
  const text = readFileSync(file, "utf8")
  const drift = driftOf(text, lines)
  if (drift.length === 0) {
    console.log(`${path.slice(3)}: in sync`)
    continue
  }
  drifted = true
  if (check) console.log(`${path.slice(3)}: out of sync at\n  ${drift.join("\n  ")}`)
  else {
    writeFileSync(file, applyManaged(text, lines))
    console.log(`${path.slice(3)}: rewrote ${drift.length} line${drift.length === 1 ? "" : "s"}`)
  }
}
if (check && drifted) process.exit(1)
