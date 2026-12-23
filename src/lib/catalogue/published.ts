// The lines of /pricing.md and /llms.txt that carry a price or the company's details, written from the same prices the pages render (`pricesOf`)
// and the company's details (`companyOf`). Each managed line is found by the text it starts with in the file's template (src/lib/site/published-text.ts,
// where it stands as its prefix alone) and written whole here; every other line is prose and stays as the template has it. The route handlers
// src/app/pricing.md/route.ts and src/app/llms.txt/route.ts serve the result (`pricingMdText`, `llmsText`). Pure.
import { seasonPassTable } from "@/lib/season-pass"
import { withArticle } from "@/lib/site/season-words"
import { DEFAULT_COMPANY_DETAILS, type Company } from "@/lib/settings/company"
import { aboutLength, dollars, zoneRuleWords, type Prices } from "./prices"
import { LLMS_TEMPLATE, PRICING_MD_TEMPLATE } from "@/lib/site/published-text"

/** One line a file must hold, found by its opening text. */
export interface ManagedLine {
  prefix: string
  line: string
}

const SITE = "https://www.trailheadirrigation.com"

/** The price and contact lines of /pricing.md. */
export function pricingMdLines(p: Prices, c: Company = DEFAULT_COMPANY_DETAILS): ManagedLine[] {
  const row = (zones: number) => seasonPassTable(p.passVisits, [zones])[0]!
  const tableLine = (label: string, zones: number) => {
    const r = row(zones)
    return { prefix: `| ${label} |`, line: `| ${label} | ${dollars(r.turnOn)} | ${dollars(r.blowout)} | **${dollars(r.total)}** | ${dollars(r.totalWithInspection)} |` }
  }
  const extra = (n: number) => `+${dollars(n)}`
  const t = p.turnOn
  const i = p.inspection
  const b = p.blowout
  return [
    { prefix: "# ", line: `# ${c.name} — Pricing` },
    { prefix: "**Contact:**", line: `**Contact:** ${c.phoneDisplay} · ${c.email}` },
    { prefix: "- **Phone:**", line: `- **Phone:** ${c.phoneDisplay}` },
    { prefix: "- **Email:**", line: `- **Email:** ${c.email}` },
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
      line: `| Winterization (Sprinkler Blowout) | **${dollars(b.price)}** (up to ${b.includedZones} zones) | ${extra(b.extraZonePrice)} per additional zone | Compressed-air blowout of all zones |`,
    },
    tableLine("Up to 6", 6),
    // 7 and 9 too: the two visits include different zone counts, so the steps between are not one figure
    tableLine("7", 7),
    tableLine("8", 8),
    tableLine("9", 9),
    tableLine("10", 10),
    tableLine("12", 12),
    {
      prefix: "| Each additional zone |",
      line: `| Each additional zone | ${extra(t.extraZonePrice)} | ${extra(b.extraZonePrice)} | **${extra(t.extraZonePrice + b.extraZonePrice)}** | ${extra(t.extraZonePrice + b.extraZonePrice + i.extraZonePrice)} |`,
    },
    {
      prefix: "Two visits on one schedule Trailhead keeps for the customer:",
      line: `Two visits on one schedule Trailhead keeps for the customer: the spring turn-on and the fall blowout. The mid-season inspection and tune-up (${p.season.inspection}, ${dollars(i.price)} up to ${i.includedZones} zones) is an optional add-on, chosen at checkout or added later. You pick your spring and fall days when you reserve, ahead of the freeze rush. One card on file is charged after each visit. Visits are billed at the standard per-zone rates in the table. Reserve at ${SITE}/season-pass or by phone.`,
    },
    {
      prefix: "Repair visit:",
      line: `Repair visit: ${dollars(p.repair.hourly)} per hour plus parts. Trailhead comes out, diagnoses the problem and takes care of small fixes where possible; anything more is walked through with the customer before work starts.`,
    },
    {
      prefix: "Spring turn-on and system check is **",
      line: `Spring turn-on and system check is **${dollars(t.price)} for up to ${t.includedZones} zones**, plus ${dollars(t.extraZonePrice)} per additional zone. This includes turn-on, full system check, adjustments, leak check, controller programming, and a water efficiency check.`,
    },
    {
      prefix: "Sprinkler winterization (blowout) costs **",
      line: `Sprinkler winterization (blowout) costs **${dollars(b.price)} for up to ${b.includedZones} zones**, plus ${dollars(b.extraZonePrice)} for each additional zone. Schedule between ${p.season.blowoutFrom} and ${p.season.blowoutTo}, before the first hard freeze.`,
    },
    {
      prefix: "Sprinkler repair is **",
      line: `Sprinkler repair is **${dollars(p.repair.hourly)} per hour plus parts**. Trailhead comes out, diagnoses the problem and takes care of small fixes where possible; anything more is walked through with the customer before work starts.`,
    },
  ]
}

/** The price and contact lines of /llms.txt. */
export function llmsLines(p: Prices, c: Company = DEFAULT_COMPANY_DETAILS): ManagedLine[] {
  const t = p.turnOn
  const i = p.inspection
  const b = p.blowout
  const r8 = dollars(p.rachio.controller8Zone)
  const r16 = dollars(p.rachio.controller16Zone)
  const withInspection = seasonPassTable(p.passVisits)[0]!.totalWithInspection
  return [
    { prefix: "- Phone:", line: `- Phone: ${c.phoneDisplay}` },
    { prefix: "- Email:", line: `- Email: ${c.email}` },
    {
      prefix: "- Christmas Light Installation:",
      line: `- Christmas Light Installation: Residential holiday lighting. Trailhead supplies the lights, C9 bulbs on socket wire cut to length for each run rather than fixed-length retail strings, installs them on rooflines and peaks, trees and bushes, walkways and railings, and wreaths and garland, and returns in January to take them down, which is included in the price. Quoted per property after a look at the house; no published price. Contact by phone ${c.phoneDisplay} or email ${c.email}. Not bookable online.`,
    },
    {
      prefix: "- Winterization (Blowout):",
      line: `- Winterization (Blowout): Compressed-air blowout to protect sprinkler systems from Colorado's freeze-thaw cycles. ${dollars(b.price)} for up to ${b.includedZones} zones, +${dollars(b.extraZonePrice)} per additional zone. Typical service time ${aboutLength(p.minutes.blowout)}. Best booked ${p.season.blowoutFrom} through ${p.season.blowoutTo}; blowouts continue through the end of ${p.season.blowoutLast}, so ${withArticle(p.season.blowoutLast)} booking is still fine. Nothing is booked in December.`,
    },
    {
      prefix: "- Season Pass: Two seasonal",
      line: `- Season Pass: Two seasonal sprinkler visits on one schedule: spring turn-on and system check (${p.season.turnOnMonthsShort}, ${zoneRuleWords(t)}) and fall blowout (${p.season.blowout}, ${zoneRuleWords(b)}). Total from ${dollars(p.seasonPassFrom)} for up to 6 zones. A mid-season inspection and tune-up (${p.season.inspection}, ${zoneRuleWords(i)}) is an optional add-on, which makes it ${dollars(withInspection)} for up to 6 zones. Visits are billed at standard per-zone rates after each visit, nothing up front; pass customers pick their spring and fall days when they reserve. Details: ${SITE}/season-pass`,
    },
    {
      prefix: "- Sprinkler Repair:",
      line: `- Sprinkler Repair: ${dollars(p.repair.hourly)} per hour plus parts. Trailhead comes out, diagnoses the problem and takes care of small fixes where possible; anything more is walked through with the customer before work starts. Details: ${SITE}/sprinkler-repair`,
    },
    {
      prefix: "- Spring Turn-On & Tune-Up:",
      line: `- Spring Turn-On & Tune-Up: Pressurize the system, run every zone, adjust heads, check for leaks, inspect the backflow, program the controller. ${dollars(t.price)} up to ${t.includedZones} zones, +${dollars(t.extraZonePrice)} per additional zone, ${aboutLength(p.minutes.turnOn)} up to ${p.turnOnBandZones} zones. Available ${p.season.turnOnSpan}; a mid-summer tune-up is the same service at the same price. Details: ${SITE}/spring-turn-on`,
    },
    { prefix: "- Sprinkler Repair (", line: `- Sprinkler Repair (${dollars(p.repair.hourly)}/hour): ${SITE}/sprinkler-repair` },
    { prefix: "- Spring Turn-On (", line: `- Spring Turn-On (${dollars(t.price)} up to ${t.includedZones} zones): ${SITE}/spring-turn-on` },
    { prefix: "- Rachio 3 (8-zone):", line: `- Rachio 3 (8-zone): ${r8} installed` },
    { prefix: "- Rachio 3 (16-zone):", line: `- Rachio 3 (16-zone): ${r16} installed` },
    {
      prefix: "- Louisville:",
      line: `- Louisville: No city cash rebate on smart controllers. Trailhead's standard installed price applies (${r8} / ${r16}). Louisville has offered free Rachio installs to eligible water customers through Resource Central; spots are limited each season (resourcecentral.org).`,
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

/** /pricing.md as it is served: the template with every price and contact line written from `p` and `c`. */
export const pricingMdText = (p: Prices, c: Company = DEFAULT_COMPANY_DETAILS): string => applyManaged(PRICING_MD_TEMPLATE, pricingMdLines(p, c))

/** /llms.txt as it is served: the template with every price and contact line written from `p` and `c`. */
export const llmsText = (p: Prices, c: Company = DEFAULT_COMPANY_DETAILS): string => applyManaged(LLMS_TEMPLATE, llmsLines(p, c))
