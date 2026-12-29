import type { ServiceArea } from "@/lib/settings/service-area"
import type { Town } from "@/lib/admin/types"

export interface TypedAddress {
  street: string
  town: Town | null
  zip: string | null
}

const ZIP = /[\s,]+(\d{5})(?:-\d{4})?\s*$/
const STATE = /[\s,]+(?:CO|Colo\.?|Colorado)\s*$/i

/**
 * An address typed in one box ("200 Spruce Ct, Lafayette, CO 80026", the website contact form) as the street, the town and the ZIP the records keep apart. The ZIP decides the town, as it does
 * everywhere, else the town's name at the end. Only a town in the service area is read: anything else is left exactly as it was typed, for a person to read.
 */
export function splitTypedAddress(typed: string, area: Pick<ServiceArea, "zips" | "towns">): TypedAddress {
  const whole: TypedAddress = { street: typed.trim(), town: null, zip: null }
  const zip = ZIP.exec(typed)?.[1] ?? null
  let rest = typed.replace(ZIP, "").replace(STATE, "").trim()
  const named = area.towns.find((t) => new RegExp(`[\\s,]${t}$`, "i").test(rest)) ?? null
  const town = zip ? (area.zips[zip] ?? null) : named
  if (!town) return whole
  if (named) rest = rest.slice(0, -named.length)
  const street = rest.replace(/[\s,]+$/, "")
  // "Erie, CO 80516" with no street, or a street with no number ("County Line Rd, Erie"): the words stay, only a real street is taken apart
  return /\d/.test(street) ? { street, town, zip } : { ...whole, town, zip }
}
