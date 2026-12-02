// The field person's visits, as the office's world has them (Storybook only). One app, one set of records (Hannah, Dec 1 2026): the customers and jobs behind a person's stops join the walkthrough's world, so the Customers and
// Jobs lists, the search and the customer page show the same people the day shows, and a tech's lists hold exactly those (docs/ROLES.md: a tech sees only the customers and jobs tied to their own visits).
// Joining is idempotent; the walkthrough's Start over clears it with everything else made in the prototype.
import type { GridJob } from "../design/JobsGridDesign"
import { customerIdOf, isRealCustomer, registerJob, rowOf } from "../design/walkthrough/jobs-data"
import { registerWorldCustomer, worldCustomer } from "../design/walkthrough/world-customers"
import { shortDate } from "@/lib/admin/format"
import type { FieldStop } from "./field-model"

/** The job a stop is a visit of. */
export const jobIdOfStop = (stop: Pick<FieldStop, "id" | "visit">): string => stop.visit?.jobId ?? `job-${stop.id}`

const billingOf = (stop: FieldStop): Pick<GridJob, "billingState" | "billing"> =>
  !stop.done ? { billingState: null, billing: "" } : stop.money === "paid" ? { billingState: "paid", billing: stop.moneyWord } : stop.money === "bill-sent" ? { billingState: "bill-sent", billing: stop.moneyWord } : { billingState: null, billing: "" }

/** The Jobs grid's row for one stop: its service, where it is, who has it and where it stands on `today`. */
export function gridRowOfStop(stop: FieldStop, today: string): GridJob {
  const stage: GridJob["stage"] = stop.done ? "done" : stop.notDone ? "unscheduled" : stop.day === today ? "today" : stop.day < today ? "late" : "scheduled"
  return {
    id: jobIdOfStop(stop),
    name: stop.customer,
    service: stop.isPass ? "Season Pass" : stop.service,
    title: stop.isPass ? `Season Pass ${stop.day.slice(0, 4)}` : stop.service,
    property: `${stop.street}, ${stop.town}`,
    stage,
    who: stop.visit?.personName ?? "No one yet",
    season: stop.isPass ? stop.day.slice(0, 4) : "",
    visits: stop.done ? "1 of 1 done" : "0 of 1 done",
    total: stop.price,
    next: stop.done ? "None" : stage === "unscheduled" ? "Unscheduled" : stage === "today" ? "Today" : shortDate(stop.day),
    ...billingOf(stop),
  }
}

/** Puts the stops' customers and jobs in the walkthrough's world (once each) and answers the customers' ids: the customers this person has visits with. */
export function joinWorld(stops: readonly FieldStop[], today: string): string[] {
  const ids = new Set<string>()
  for (const stop of stops) {
    const id = customerIdOf(stop.customer)
    ids.add(id)
    if (!isRealCustomer(id) && !worldCustomer(id)) {
      const y = stop.yard
      registerWorldCustomer(id, {
        name: stop.customer,
        phone: stop.phone ?? "",
        email: `${stop.customer.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
        channel: "text",
        street: stop.street,
        town: stop.town,
        since: "2026-10-01",
        ...(stop.card ? { card: { brand: stop.card.brand ? stop.card.brand[0]!.toUpperCase() + stop.card.brand.slice(1) : "Card", last4: stop.card.last4, expires: "08/28" } } : {}),
        ...(y?.zones ? { yard: [String(y.zones), y.controller ?? "Not set", y.gateCode ?? "None"] as [string, string, string] } : {}),
      })
    }
    if (!rowOf(jobIdOfStop(stop))) registerJob(gridRowOfStop(stop, today))
  }
  return [...ids]
}
