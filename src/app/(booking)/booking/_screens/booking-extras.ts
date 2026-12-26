// The service-specific answers of the booking form's details step (the Rachio install's controller and Wi-Fi, water efficiency's goals, the installation visit's project and area), and the review facts
// they add. Split out of booking-form-model.ts; that file re-exports it, so every import still works. Pure.
import type { ReceiptFact } from "@/components/blocks/BookingReceipt"
import type { ServiceEntry } from "@/lib/booking/services"

/** What a service-specific question may be answered with, and the answers held for it. */
export const CONTROLLER_BRANDS = ["Not sure", "Hunter", "Rain Bird", "Rachio", "Toro", "Orbit", "Irritrol", "Other"] as const
export const EFFICIENCY_GOALS = ["A high water bill", "Dry spots", "A garden bed to put on drip"] as const
export type Wifi = "yes" | "no" | "unsure"
export type InstallType = "new" | "replace"
export interface Extras {
  /** Rachio: the controller there now */
  brand: string
  /** Rachio: Wi-Fi at the controller */
  wifi: Wifi | null
  /** Water efficiency: what to improve */
  goals: string[]
  /** Installation: a new lawn or replacing a system */
  installType: InstallType | null
  /** Installation: the rough area, square feet */
  area: string
}
export const NO_EXTRAS: Extras = { brand: "", wifi: null, goals: [], installType: null, area: "" }
export const WIFI_WORDS: Record<Wifi, string> = { yes: "Yes", no: "No", unsure: "Not sure" }
export const INSTALL_WORDS: Record<InstallType, string> = { new: "A new lawn", replace: "Replacing a system" }

/** The facts a service-specific answer adds to the review's receipt. */
export function extraFacts(service: ServiceEntry, x: Extras): ReceiptFact[] {
  const rows: ReceiptFact[] = []
  if (service.details === "rachio") {
    if (x.brand) rows.push({ label: "Controller now", value: [x.brand] })
    if (x.wifi) rows.push({ label: "Wi-Fi at the controller", value: [WIFI_WORDS[x.wifi]] })
  }
  if (service.details === "efficiency" && x.goals.length) rows.push({ label: "To improve", value: x.goals })
  if (service.details === "install") {
    if (x.installType) rows.push({ label: "Project", value: [INSTALL_WORDS[x.installType]] })
    if (x.area.trim()) rows.push({ label: "Rough area", value: [`${x.area.trim()} square feet`] })
  }
  return rows
}
