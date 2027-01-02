import type { BusyBlock, CapacityKind, SeasonWindow, Town, Weekday } from "@/lib/admin/types"

/** The pieces of the organization the scheduler reads; the rows from `person`, `area` and the settings column fit these. */
export interface SchedPerson {
  id: string
  /** the person's name, "Ryan Garner" */
  name: string
  /** the truck they drive, as a label: "Truck 1"; null when they are off the schedule */
  truck: string | null
  workingDays: Weekday[]
  capacityByKind: Record<CapacityKind, number>
  active?: boolean
}

export interface SchedArea {
  id: string
  name: string
  towns: Town[]
  springOrder?: number
  fallOrder?: number
}

export interface SchedSettings {
  windows: SeasonWindow[]
  bufferPercentEarly: number
  bufferPercentLate: number
  /** Season Pass timing; absent reads the defaults (`seasonTiming`) */
  seasonPass?: import("@/lib/admin/types").SeasonPassSettings
}

export type { BusyBlock, CapacityKind, SeasonWindow, Town, Weekday }

export const TIME_ZONE = "America/Denver"

/** Minutes a visit takes when its row has no length yet (the audit's measured medians). */
const DEFAULT_MINUTES: Record<string, number> = { "turn-on": 60, inspection: 90, blowout: 30, repair: 120, consult: 30, "rachio-install": 120 }
export const defaultMinutes = (kind: string): number => DEFAULT_MINUTES[kind] ?? 60

