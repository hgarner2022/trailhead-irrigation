import type { UnscheduledJob } from "./scheduler-panels-types"

export type UnscheduledSort = "oldest" | "newest" | "name" | "town" | "preference"

/**
 * Oldest: the job made first on top. Newest: the reverse. Name: A to Z. Town: by town, then name. Preference: by the first day of the customer's timing preference in the visit's season
 * (turn-ons before blowouts), a visit with no preference last. Ties go to the name, then the id, so the order never jumps. Returns a new array.
 */
export function sortJobs(jobs: readonly UnscheduledJob[], sort: UnscheduledSort): UnscheduledJob[] {
  const name = (a: UnscheduledJob, b: UnscheduledJob) => a.customer.localeCompare(b.customer) || a.id.localeCompare(b.id)
  const list = [...jobs]
  if (sort === "name") return list.sort(name)
  if (sort === "town") return list.sort((a, b) => a.town.localeCompare(b.town) || name(a, b))
  if (sort === "preference") return list.sort((a, b) => (a.preferenceFrom ?? "9999").localeCompare(b.preferenceFrom ?? "9999") || name(a, b))
  const sign = sort === "newest" ? -1 : 1
  return list.sort((a, b) => sign * a.addedOn.localeCompare(b.addedOn) || name(a, b))
}
