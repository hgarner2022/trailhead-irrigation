// The believable fake people and the addresses the end-to-end suite uses. Every address ends in `.test` (a name that can never be registered)
// and every phone is a 555-01xx number, so even a leak could reach nobody. Shared by the seed and the specs; no imports.

export const ORG_ID = "org_trailhead"
export const OWNER = { id: "person_truck-1", name: "Ryan Garner", email: "ryan.owner@trailhead-e2e.test" }
export const TECH = { id: "person_truck-2", name: "Tech Two", email: "tech.two@trailhead-e2e.test" }

export interface FakeCustomer {
  id: string
  first: string
  last: string
  email: string
  phone: string
  address: string
}

const customer = (key: string, first: string, last: string, phone: string, address: string): FakeCustomer => ({
  id: `cus_e2e_${key}`, first, last, email: `${first}.${last}@e2e-customers.test`.toLowerCase(), phone, address,
})

/** One customer per walk-through, so no test reads or changes what another one needs. */
export const CUSTOMERS = {
  /** 1: signs in, reads Home and Visits, opens a visit; has a past paid visit and a coming one */
  maya: customer("maya", "Maya", "Rivera", "+13035550101", "412 Briggs St"),
  /** 2: changes the day of a coming visit */
  dana: customer("dana", "Dana", "Whitfield", "+13035550102", "88 Kenosha Dr"),
  /** 2: cancels a coming visit */
  leo: customer("leo", "Leo", "Brandt", "+13035550103", "1520 Cheesman St"),
  /** 3: has a done visit and an unpaid invoice with a pay link */
  priya: customer("priya", "Priya", "Nair", "+13035550104", "26 Sunset Ct"),
  /** 5: a visit today for the office to mark done and take a check for */
  chris: customer("chris", "Chris", "Alder", "+13035550105", "903 Wells St"),
  /** 7: texts the company number */
  tom: customer("tom", "Tom", "Okafor", "+13035550106", "77 Powers Ln"),
  /** 8: the tech's own visit today */
  grace: customer("grace", "Grace", "Lindqvist", "+13035550107", "310 Compass Dr"),
  /** 8: the owner's visit today, which the tech must not open */
  henry: customer("henry", "Henry", "Ostrom", "+13035550108", "5 Vista Ridge Cir"),
  /** 12: a visit today on the Schedule for the office to move to the other person, quietly, and put back */
  kit: customer("kit", "Kit", "Marsh", "+13035550109", "27 Tamarack Dr"),
  /** 14: a coming visit the office cancels and tells the customer about (Cancel and text the customer) */
  ned: customer("ned", "Ned", "Quill", "+13035550110", "61 Larkspur Way"),
} as const

export const INVOICE = { id: "inv_e2e_priya", number: "INV-2026-0001", total: 145 } as const
export const VISIT_IDS = {
  mayaComing: "vis_e2e_maya_coming",
  danaComing: "vis_e2e_dana_coming",
  leoComing: "vis_e2e_leo_coming",
  chrisToday: "vis_e2e_chris_today",
  graceToday: "vis_e2e_grace_today",
  henryToday: "vis_e2e_henry_today",
  kitToday: "vis_e2e_kit_today",
  nedComing: "vis_e2e_ned_coming",
} as const

/** The address a text to the company number is sent from, for the inbound-text walk-throughs. */
export const COMPANY_NUMBER = "+13035550199"

const mountainDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit" })

/** The Mountain calendar day `offset` days from today, as YYYY-MM-DD. Noon UTC keeps the arithmetic clear of a daylight-saving edge. */
export function dayFromToday(offset: number): string {
  const base = new Date(`${mountainDay.format(new Date())}T12:00:00Z`)
  base.setUTCDate(base.getUTCDate() + offset)
  return base.toISOString().slice(0, 10)
}

/** Today, or Monday when today is a Sunday: a day someone works, for the walk-throughs that move a visit between people. */
export function workdayFromToday(): string {
  const today = dayFromToday(0)
  return new Date(`${today}T12:00:00Z`).getUTCDay() === 0 ? dayFromToday(1) : today
}
