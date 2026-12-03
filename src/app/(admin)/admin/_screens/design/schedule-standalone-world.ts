// The calendar the standalone Schedule prototype stories (Admin/Schedule prototype) are drawn on: the ONE sample world (Dec 3 2026, round 2), the same Thursday, November 12 and the same Ryan Garner and Aaron Lee the office walkthrough
// and the team app show, never a frozen copy of an older one. A function, because the walkthrough's world is built when it is asked for.
import type { ProtoWorld } from "./schedule-prototype-model"
import { buildWalkWorld } from "./walkthrough/visits-data"

export const standaloneWorld = (): ProtoWorld => buildWalkWorld()
