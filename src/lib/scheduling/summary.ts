/**
 * The crew's morning note, pure: what tomorrow holds, who is where, what moved in Jobber this week and what yesterday
 * left unmarked. Plain sentences; a part with nothing to say is left out.
 */
export interface CrewVisit {
  personName: string
  town: string
}

export interface CrewSummaryInput {
  tomorrow: CrewVisit[]
  /** visits Ryan or the crew moved in Jobber this week */
  movedInJobber: number
  /** visits from yesterday nobody marked done */
  notMarkedDone: number
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** "Erie", "Erie and Firestone", "Erie, Firestone and Longmont". */
export const listWords = (items: string[]): string => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`)

/** "Tomorrow: 12 visits, Ryan Garner in Erie and Firestone (7), Tech Two in Longmont (5). 3 moved in Jobber this week. 2 visits from yesterday are late." */
export function crewSummary(input: CrewSummaryInput): string {
  const parts: string[] = []
  if (input.tomorrow.length === 0) parts.push("Tomorrow: nothing on the calendar.")
  else {
    const byPerson = new Map<string, CrewVisit[]>()
    for (const v of input.tomorrow) byPerson.set(v.personName, [...(byPerson.get(v.personName) ?? []), v])
    const people = [...byPerson.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, visits]) => `${name} in ${listWords([...new Set(visits.map((v) => v.town))].sort())} (${visits.length})`)
    parts.push(`Tomorrow: ${plural(input.tomorrow.length, "visit")}, ${people.join(", ")}.`)
  }
  if (input.movedInJobber > 0) parts.push(`${input.movedInJobber} moved in Jobber this week.`)
  if (input.notMarkedDone > 0) parts.push(`${plural(input.notMarkedDone, "visit")} from yesterday ${input.notMarkedDone === 1 ? "is" : "are"} late.`)
  return parts.join(" ")
}

/** "8 to 10 am" for a visit that starts at 08:00: the two-hour window the day-before text gives. */
export function twoHourWindow(startTime: string): string {
  const hour = Number(startTime.slice(0, 2))
  const end = hour + 2
  const word = (h: number) => `${h % 12 === 0 ? 12 : h % 12}`
  const ampm = (h: number) => (h >= 12 ? "pm" : "am")
  return ampm(hour) === ampm(end) ? `${word(hour)} to ${word(end)} ${ampm(end)}` : `${word(hour)} ${ampm(hour)} to ${word(end)} ${ampm(end)}`
}
