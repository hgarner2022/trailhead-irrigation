// The price lines of public/pricing.md and public/llms.txt, written from the same prices the pages render (`pricesOf`). Each managed line is
// found by the text it starts with; `npm run sync-pricing` rewrites those lines and `published.test.ts` fails when a file has drifted from
// this module. Every other line of both files is prose and stays hand-written. Pure.
import { seasonPassTable } from "@/lib/season-pass"
import { aboutLength, dollars, type Prices } from "./prices"

/** One line a file must hold, found by its opening text. */
export interface ManagedLine {
  prefix: string
  line: string
}

const SITE = "https://www.trailheadirrigation.com"

/** The price lines of public/pricing.md. */
export function pricingMdLines(p: Prices): ManagedLine[] {
  const table = seasonPassTable(p.passVisits)
  const row = (zones: number) => table.find((r) => r.zones === zones)!
  const tableLine = (label: string, zones: number) => {
    const r = row(zones)
    return { prefix: `| ${label} |`, line: `| ${label} | ${dollars(r.turnOn)} | ${dollars(r.blowout)} | **${dollars(r.total)}** | ${dollars(r.totalWithInspection)} |` }
  }
  const extra = (n: number) => `+${dollars(n)}`
  const t = p.turnOn
  const i = p.inspection
  const b = p.blowout
  return [
    {
      prefix: "| Spring Turn-On + System Check |",
      line: `| Spring Turn-On + System Check | **${dollars(t.price)}** (up to ${t.includedZones} zones) | ${extra(t.extraZonePrice)} per additional zone | Turn-on, full system check, head adjustments, leak check, controller programming, water efficiency check |`,
    },
    {
      prefix: "| Mid-Season Sprinkler Inspection & Tune-Up |",
      line: `| Mid-Season Sprinkler Inspection & Tune-Up | **${dollars(i.price)}** (up to ${i.includedZones} zones) | ${extra(i.extraZonePrice)} per additional zone | Full system check, adjustments, issue detection, diagnostics, water efficiency check, recommendations report |`,
    },
    {
      prefix: "| Winterization (Sprinkler Blowout) |",
      line: `| Winterization (Sprinkler Blowout) | **${dollars(b.price)}** (up to ${b.includedZones} zones) | ${extra(b.extraZonePrice)} per additional zone | Compressed-air blowout of all zones, backflow protection, winter-ready verification |`,
    },
    tableLine("Up to 6", 6),
    tableLine("8", 8),
    tableLine("10", 10),
    tableLine("12", 12),
    {
      prefix: "| Each additional zone |",
      line: `| Each additional zone | ${extra(t.extraZonePrice)} | ${extra(b.extraZonePrice)} | **${extra(t.extraZonePrice + b.extraZonePrice)}** | ${extra(t.extraZonePrice + b.extraZonePrice + i.extraZonePrice)} |`,
    },
    {
      prefix: "Two visits on one schedule Trailhead keeps for the customer:",
      line: `Two visits on one schedule Trailhead keeps for the customer: the spring turn-on and the fall blowout. The mid-season inspection and tune-up (July, ${dollars(i.price)} up to ${i.includedZones} zones) is an optional add-on, chosen at checkout or added later. You pick your spring and fall days when you reserve, ahead of the freeze rush. One card on file is charged after each visit. Visits are billed at the standard per-zone rates in the table. Reserve at ${SITE}/season-pass or by phone.`,
    },
    {
      prefix: "Repair visit:",
      line: `Repair visit: ${dollars(p.repair.visit)}, which covers the diagnosis; small fixes are taken care of during the visit where possible. Larger repairs are quoted before work starts, with labor at ${dollars(p.repair.hourly)} per hour plus parts.`,
    },
    {
      prefix: "Spring turn-on and system check is **",
      line: `Spring turn-on and system check is **${dollars(t.price)} for up to ${t.includedZones} zones**, plus ${dollars(t.extraZonePrice)} per additional zone. This includes turn-on, full system check, adjustments, leak check, controller programming, and a water efficiency check.`,
    },
    {
      prefix: "Sprinkler winterization (blowout) costs **",
      line: `Sprinkler winterization (blowout) costs **${dollars(b.price)} for up to ${b.includedZones} zones**, plus ${dollars(b.extraZonePrice)} for each additional zone. Schedule between late September and October, before the first hard freeze.`,
    },
    {
      prefix: "A repair visit is **",
      line: `A repair visit is **${dollars(p.repair.visit)}**, which covers the diagnosis, and small fixes are taken care of during the visit where possible. Anything bigger is priced before any work begins, at ${dollars(p.repair.hourly)} per hour plus parts.`,
    },
  ]
}

/** The price lines of public/llms.txt. */
export function llmsLines(p: Prices): ManagedLine[] {
  const t = p.turnOn
  const i = p.inspection
  const b = p.blowout
  const r8 = dollars(p.rachio.controller8Zone)
  const r16 = dollars(p.rachio.controller16Zone)
  const withInspection = seasonPassTable(p.passVisits)[0]!.totalWithInspection
  return [
    {
      prefix: "- Winterization (Blowout):",
      line: `- Winterization (Blowout): Compressed-air blowout to protect sprinkler systems from Colorado's freeze-thaw cycles. ${dollars(b.price)} for up to ${b.includedZones} zones, +${dollars(b.extraZonePrice)} per additional zone. Typical service time ${aboutLength(p.minutes.blowout)}. Best booked late September through October; blowouts continue through the end of November, so a November booking is still fine. Nothing is booked in December.`,
    },
    {
      prefix: "- Season Pass: Two seasonal",
      line: `- Season Pass: Two seasonal sprinkler visits on one schedule: spring turn-on and system check (April-May, ${dollars(t.price)} up to ${t.includedZones} zones) and fall blowout (October, ${dollars(b.price)} up to ${b.includedZones} zones). Total from ${dollars(p.seasonPassFrom)} for up to 6 zones; each additional zone is +${dollars(t.extraZonePrice)} per visit (+${dollars(t.extraZonePrice + b.extraZonePrice)} on the pass). A mid-season inspection and tune-up (July, ${dollars(i.price)} up to ${i.includedZones} zones) is an optional add-on, which makes it ${dollars(withInspection)} for up to 6 zones. Visits are billed at standard per-zone rates after each visit, nothing up front; pass customers pick their spring and fall days when they reserve. Details: ${SITE}/season-pass`,
    },
    {
      prefix: "- Sprinkler Repair:",
      line: `- Sprinkler Repair: ${dollars(p.repair.visit)} per visit, which covers the diagnosis; small fixes are taken care of during the visit where possible. Larger repairs are quoted before work starts at ${dollars(p.repair.hourly)} per hour plus parts. Details: ${SITE}/sprinkler-repair`,
    },
    {
      prefix: "- Spring Turn-On & Tune-Up:",
      line: `- Spring Turn-On & Tune-Up: Pressurize the system, run every zone, adjust heads, check for leaks, inspect the backflow, program the controller. ${dollars(t.price)} up to ${t.includedZones} zones, +${dollars(t.extraZonePrice)} per additional zone, ${aboutLength(p.minutes.turnOn)} up to ${p.turnOnBandZones} zones. Available late April through May; a mid-summer tune-up is the same service at the same price. Details: ${SITE}/spring-turn-on`,
    },
    { prefix: "- Sprinkler Repair (", line: `- Sprinkler Repair (${dollars(p.repair.visit)}/visit): ${SITE}/sprinkler-repair` },
    { prefix: "- Spring Turn-On (", line: `- Spring Turn-On (${dollars(t.price)} up to ${t.includedZones} zones): ${SITE}/spring-turn-on` },
    { prefix: "- Rachio 3 (8-zone):", line: `- Rachio 3 (8-zone): ${r8} installed` },
    { prefix: "- Rachio 3 (16-zone):", line: `- Rachio 3 (16-zone): ${r16} installed` },
    {
      prefix: "- Louisville:",
      line: `- Louisville: No city-administered smart-controller rebate. Trailhead's standard installed price applies (${r8} / ${r16}). The financial benefit comes from reduced outdoor water use (20–30% savings, ~8,000–15,000 gallons per year on a typical Front Range home) which usually pays back the install in 2–4 watering seasons.`,
    },
  ]
}

const linesStarting = (lines: readonly string[], prefix: string) => lines.flatMap((l, n) => (l.startsWith(prefix) ? [n] : []))

/** The managed lines of a file that are missing, doubled, or say something other than this module: empty when the file is in sync. */
export function driftOf(text: string, managed: readonly ManagedLine[]): string[] {
  const lines = text.split("\n")
  return managed.flatMap(({ prefix, line }) => {
    const at = linesStarting(lines, prefix)
    if (at.length !== 1) return [`${prefix} (found ${at.length} lines, want 1)`]
    return lines[at[0]!] === line ? [] : [prefix]
  })
}

/** The file with every managed line rewritten. A prefix that matches no line, or more than one, is an error: the file's prose changed and the module must follow. */
export function applyManaged(text: string, managed: readonly ManagedLine[]): string {
  const lines = text.split("\n")
  for (const { prefix, line } of managed) {
    const at = linesStarting(lines, prefix)
    if (at.length !== 1) throw new Error(`"${prefix}" starts ${at.length} lines; it must start exactly one`)
    lines[at[0]!] = line
  }
  return lines.join("\n")
}
