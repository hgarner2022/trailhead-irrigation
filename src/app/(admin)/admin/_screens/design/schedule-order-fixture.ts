import type { GridBlock } from "@/components/blocks/time-grid-model"
import { pointNear } from "./schedule-prototype-data"
import { standaloneWorld } from "./schedule-standalone-world"

// Ryan's Friday, Nov 13, for the Order the day story: his two stops with a time (Lafayette, Erie) and three with no set time, named so they are driven in a poor order (Longmont, Broomfield,
// Firestone). Ordering them into the gaps saves well over 20 minutes of driving. The unit test reads the saving.

export const ORDER_DAY = "2026-11-13"
const RYAN = "person_truck-1"
const loose = (id: string, town: GridBlock["town"], title: string): GridBlock => ({ id, day: ORDER_DAY, personId: RYAN, start: null, minutes: 30, title, name: title.split(" ")[0]!, kind: "repair", town, service: "Repair" })

export function orderStory() {
  const world = standaloneWorld()
  const extra = [loose("a-long", "Longmont", "Bross St"), loose("b-bro", "Broomfield", "Hill Rd"), loose("c-fire", "Firestone", "Aspen Dr")]
  return {
    visits: [...world.visits, ...extra],
    meta: { ...world.meta, ...Object.fromEntries(extra.map((b) => [b.id, { customer: `${b.name} Customer`, ...pointNear(b.town, b.id) }])) },
  }
}

/** Ryan's Thursday with one more visit that starts while his 11:45 repair is under way (the sample day has no double booking), for the story of two overlapping visits side by side. */
export function overlapStory() {
  const world = standaloneWorld()
  const extra: GridBlock = { id: "w-overlap", day: "2026-11-12", personId: RYAN, start: 12 * 60 + 15, minutes: 30, title: "Hill Rd", name: "Hill", kind: "blowout", town: "Erie", service: "Fall blowout" }
  return { visits: [...world.visits, extra], meta: { ...world.meta, [extra.id]: { customer: "Hill Customer", ...pointNear(extra.town, extra.id) } } }
}
