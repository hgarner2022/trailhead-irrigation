import type { GridBlock } from "@/components/blocks/time-grid-model"
import { SEASON_JOBS, SEASON_TODAY } from "@/components/blocks/unscheduled-season-fixture"
import { addDays } from "@/lib/admin/calendar"
import { AARON_ID, RYAN_ID, STAFF } from "@/lib/admin/fixtures/world"
import type { Town, VisitKind } from "@/lib/admin/types"
import { serviceFor } from "@/lib/services"
import { pointNear } from "./schedule-prototype-data"
import type { Meta, ProtoJob, ProtoWorld } from "./schedule-prototype-model"

// The calendar the season stories are drawn on (Screens/Schedule prototype/Season of pass visits; the design of Dec 15 2026). Today is Monday, April 5, 2027. Ryan Garner and Aaron Lee, the
// prototype's two people, have two weeks partly booked: repairs and other one-off work until the spring season opens, then the first turn-ons. Forty-five visits have no day
// (`unscheduled-season-fixture.ts`). SAMPLE data; days are counted from today, so no season date is typed here.

const R = RYAN_ID
const A = AARON_ID
const NAMES: Partial<Record<VisitKind, string>> = { "turn-on": "Spring turn-on", blowout: "Fall blowout", repair: "Sprinkler repair", inspection: "Mid-season inspection", other: "Water efficiency and drip" }
const lengthOf = (kind: VisitKind, zones: number) => (kind === "other" ? 90 : (serviceFor(kind, zones)?.slotMinutes ?? 60))

type Booked = [dayFromToday: number, personId: string, start: string, kind: VisitKind, town: Town, customer: string, address: string, zones?: number]

const BOOKED: Booked[] = [
  // the week of today: one-off work, before the turn-on season opens
  [0, R, "08:00", "repair", "Erie", "Lindsey Coleman", "1422 Weld County Rd 5"],
  [0, R, "10:30", "repair", "Erie", "Hector Ramos", "310 Moffat St"],
  [0, R, "13:30", "other", "Lafayette", "Paula Whitfield", "745 S Bermont Ave"],
  [0, A, "08:30", "repair", "Longmont", "Greg Tanaka", "1620 Hover St"],
  [0, A, "11:30", "repair", "Longmont", "Diane Ferro", "233 Pratt St"],
  [1, R, "08:00", "repair", "Louisville", "Colin Mast", "1044 Lincoln Ave"],
  [1, R, "11:00", "repair", "Lafayette", "Yvonne Baird", "412 E Simpson St"],
  [1, A, "09:00", "repair", "Firestone", "Trent Aguilar", "5871 Shenandoah Ave"],
  [1, A, "13:00", "other", "Firestone", "Marla Quist", "11284 Colony Cir"],
  [2, R, "09:00", "repair", "Broomfield", "Evan Stroud", "2150 W 10th Ave"],
  [2, R, "13:00", "repair", "Broomfield", "Naomi Feld", "880 Kohl St"],
  [2, A, "08:00", "repair", "Erie", "Jill Carmody", "655 Evans St"],
  [3, R, "08:00", "repair", "Erie", "Rob Tennant", "1905 Powell St"],
  [3, A, "10:00", "repair", "Longmont", "Sheila Duarte", "920 Bross St"],
  [3, A, "13:30", "other", "Longmont", "Amos Reinholt", "1711 Spencer St"],
  [4, R, "09:30", "repair", "Louisville", "Faye Lindholm", "530 Grant Ave"],
  [4, A, "08:00", "repair", "Lafayette", "Otis Barlow", "1166 Elysian Field Dr"],
  // next week: the season opens on its Thursday, and the first turn-ons are already on it
  [7, R, "08:00", "repair", "Erie", "Carmen Ibarra", "742 Main St"],
  [7, A, "09:00", "repair", "Broomfield", "Doug Pruitt", "3395 Shadow Ridge Rd"],
  [8, R, "10:00", "other", "Lafayette", "Ingrid Sorensen", "605 W Cannon St"],
  [9, A, "08:30", "repair", "Longmont", "Wes Hanley", "1338 Carolina Ave"],
  [10, R, "08:00", "turn-on", "Erie", "Bev Castellano", "1580 Mason St", 8],
  [10, R, "09:30", "turn-on", "Erie", "Hugh Sato", "426 Balcolm St", 6],
  [10, R, "11:00", "turn-on", "Erie", "Lorna Pike", "2031 Stonehenge Dr", 10],
  [10, A, "08:00", "turn-on", "Longmont", "Abel Moreno", "1025 Venice St", 8],
  [10, A, "09:30", "turn-on", "Longmont", "Tara Whitley", "347 Baker St", 8],
  [11, R, "08:00", "turn-on", "Lafayette", "Neil Brandvold", "990 Stein St", 6],
  [11, R, "09:30", "turn-on", "Lafayette", "Chloe Arnett", "128 Lucerne Dr", 8],
  [11, A, "08:00", "turn-on", "Broomfield", "Ruben Salas", "1460 Agate St", 12],
]

const clock = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const streetOf = (address: string) => address.replace(/^\d+\s+/, "")

function booked(): { visits: GridBlock[]; meta: Record<string, Meta> } {
  const visits: GridBlock[] = []
  const meta: Record<string, Meta> = {}
  BOOKED.forEach(([n, personId, start, kind, town, customer, address, zones = 6], i) => {
    const id = `s-${i + 1}`
    visits.push({ id, day: addDays(SEASON_TODAY, n), personId, start: clock(start), minutes: lengthOf(kind, zones), title: streetOf(address), name: customer.split(" ")[0]!, kind, town, service: NAMES[kind] ?? "Repair" })
    meta[id] = { customer, address, ...pointNear(town, id) }
  })
  return { visits, meta }
}

export function seasonWorld(): ProtoWorld {
  const { visits, meta } = booked()
  const unscheduled: ProtoJob[] = SEASON_JOBS.map((j) => ({ ...j }))
  for (const j of unscheduled) meta[j.id] = { customer: j.customer, address: j.street, lat: j.lat!, lng: j.lng! }
  return { today: SEASON_TODAY, now: { day: SEASON_TODAY, minutes: 9 * 60 + 20 }, people: STAFF.filter((p) => Boolean(p.truck)).map((p) => ({ ...p })), visits, meta, unscheduled, timeOff: [] }
}
