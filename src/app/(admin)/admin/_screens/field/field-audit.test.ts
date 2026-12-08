import fs from "node:fs"
import { expect, it } from "vitest"
import { serviceCost, serviceFor } from "@/lib/services"
import { FINISHED, RYAN_FINISHED, RYAN_STOPS, STOPS, WORLD_VISITS } from "./field-fixture"

// The data audit of the field sample world (Dec 3 2026, one world for both people): every visit's person, town, service, start, span shown, catalogue minutes and price against the catalogue. The assertions always run; with WRITE_AUDIT set to a path the table is written there too.
it("every visit matches the catalogue, and the table can be written", () => {
  const rows: string[] = ["| world | visit | customer | town | person | service | zones | start | span shown | catalogue minutes | price | catalogue price |", "|---|---|---|---|---|---|---|---|---|---|---|---|"]
  const add = (world: string, list: typeof STOPS) => {
    for (const s of list) {
      const v = s.visit!
      const z = v.property?.zones ?? 6
      const d = serviceFor(v.kind, z)!
      expect(s.price).toBe(serviceCost(d, z))
      expect(v.minutes).toBe(d.slotMinutes)
      rows.push(`| ${world} | ${s.id} | ${s.customer} | ${s.town} | ${v.personName} | ${s.service} | ${z} | ${s.window} | ${s.span ?? "start only"} | ${d.slotMinutes} | $${s.price} | $${serviceCost(d, z)} |`)
    }
  }
  add("Aaron's own (STOPS; Ryan reads the same stops through People and Everyone)", STOPS)
  add("Ryan's own (RYAN_STOPS)", RYAN_STOPS)
  add("Aaron, every visit complete (FINISHED)", FINISHED)
  add("Ryan, every visit complete (RYAN_FINISHED)", RYAN_FINISHED)
  expect(new Set(WORLD_VISITS.map((v) => v.id)).size).toBe(WORLD_VISITS.length)
  if (process.env.WRITE_AUDIT) fs.writeFileSync(process.env.WRITE_AUDIT, rows.join("\n") + "\n")
})
