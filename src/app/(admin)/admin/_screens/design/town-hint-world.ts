import type { GridBlock } from "@/components/blocks/time-grid-model"
import { SEASON_JOBS, SEASON_TODAY } from "@/components/blocks/unscheduled-season-fixture"
import { addDays } from "@/lib/admin/calendar"
import { RYAN_ID, STAFF } from "@/lib/admin/fixtures/world"
import type { Town, VisitKind } from "@/lib/admin/types"
import { serviceFor } from "@/lib/services"
import { pointNear } from "./schedule-prototype-data"
import type { Meta, ProtoWorld } from "./schedule-prototype-model"

// SAMPLE DATA for the town hint and Check tomorrow stories: one person, Monday to Friday, 10:00 am to 6:00 pm, starting from Erie (the offer rule's default start point). Nobody here is a real
// customer. Today is Monday, April 5, 2027.

export const TOMORROW = addDays(SEASON_TODAY, 1)

const NAMES: Partial<Record<VisitKind, string>> = { "turn-on": "Spring turn-on", repair: "Repair", other: "Water efficiency and drip" }
const RYAN = { ...STAFF.find((p) => p.id === RYAN_ID)!, hoursStart: "10:00", hoursEnd: "18:00" }

type Booked = [dayFromToday: number, start: string, kind: VisitKind, town: Town, customer: string, address: string]

const clock = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

function worldOf(rows: Booked[], unscheduled: ProtoWorld["unscheduled"]): ProtoWorld {
  const visits: GridBlock[] = []
  const meta: Record<string, Meta> = {}
  rows.forEach(([n, start, kind, town, customer, address], i) => {
    const id = `h-${i + 1}`
    const minutes = kind === "other" ? 90 : (serviceFor(kind, 6)?.slotMinutes ?? 60)
    visits.push({ id, day: addDays(SEASON_TODAY, n), personId: RYAN_ID, start: clock(start), minutes, title: address.replace(/^\d+\s+/, ""), name: customer.split(" ")[0]!, kind, town, service: NAMES[kind] ?? "Repair" })
    meta[id] = { customer, address, ...pointNear(town, id) }
  })
  for (const j of unscheduled) meta[j.id] = { customer: j.customer, address: j.street, lat: j.lat!, lng: j.lng! }
  return { today: SEASON_TODAY, now: { day: SEASON_TODAY, minutes: 10 * 60 + 20 }, people: [RYAN], visits, meta, unscheduled, timeOff: [] }
}

/** Ten visits with no day, and work already booked on days inside their Preferences. */
export function townHintWorld(): ProtoWorld {
  const waiting = ["Andrea Dalton", "Marcus Bell", "Dev Patel", "Carla Voss", "Ben Alder", "Maya Ortiz", "Cassie Hart", "Megan Grant"]
  const jobs = SEASON_JOBS.filter((j) => j.kind === "turn-on" && waiting.includes(j.customer)).map((j) => ({ ...j }))
  return worldOf(
    [
      [1, "10:00", "repair", "Erie", "Lindsey Coleman", "1422 Weld County Rd 5"],
      [10, "10:00", "turn-on", "Longmont", "Abel Moreno", "1025 Venice St"],
      [11, "10:00", "turn-on", "Lafayette", "Neil Brandvold", "990 Stein St"],
      [15, "10:00", "turn-on", "Erie", "Bev Castellano", "1580 Mason St"],
      [17, "14:00", "turn-on", "Louisville", "Faye Lindholm", "530 Grant Ave"],
      [22, "10:00", "turn-on", "Firestone", "Trent Aguilar", "5871 Shenandoah Ave"],
      [29, "10:00", "turn-on", "Broomfield", "Ruben Salas", "1460 Agate St"],
      [30, "10:00", "turn-on", "Erie", "Hugh Sato", "426 Balcolm St"],
    ],
    jobs,
  )
}

/** Tomorrow as booked: `messy` has one tight gap and one return to Erie; else the same visits in an order with room. */
export function checkWorld(messy = true): ProtoWorld {
  const erie1 = ["repair", "Erie", "Lindsey Coleman", "1422 Weld County Rd 5"] as const
  const longmont1 = ["repair", "Longmont", "Greg Tanaka", "1620 Hover St"] as const
  const erie2 = ["repair", "Erie", "Hector Ramos", "310 Moffat St"] as const
  const longmont2 = ["repair", "Longmont", "Diane Ferro", "233 Pratt St"] as const
  const rows: Booked[] = messy
    ? [[1, "10:00", ...erie1], [1, "11:15", ...longmont1], [1, "13:30", ...erie2], [1, "15:30", ...longmont2]]
    : [[1, "10:00", ...erie1], [1, "11:30", ...erie2], [1, "13:30", ...longmont1], [1, "15:30", ...longmont2]]
  return worldOf(rows, [])
}
