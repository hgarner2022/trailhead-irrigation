import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { UnscheduledPanel } from "./UnscheduledPanel"
import { SEASON_JOBS, SEASON_TODAY, seasonPreference } from "./unscheduled-season-fixture"
import { NO_FILTERS, NO_PREFERENCE, daysInPreference, filterJobs, filterOptions, groupJobs, isFiltered, withSeasonYears } from "./unscheduled-worklist-model"

const XL = "(min-width: 1280px)"
function stub(wide: boolean) {
  vi.stubGlobal("matchMedia", vi.fn((q: string) => ({ matches: wide && (q === XL || q === "(min-width: 1024px)"), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
}
afterEach(() => vi.unstubAllGlobals())

const EARLY = seasonPreference("turn-on", "earlier")
const MID = seasonPreference("turn-on", "recommended")
const LATE = seasonPreference("turn-on", "later")
const rows = () => [...document.querySelectorAll('[data-slot="unscheduled-row"]')]

describe("the season fixture", () => {
  it("holds 36 turn-ons, 6 blowouts and 3 one-off jobs, with every Preference read from the season's settings", () => {
    expect(SEASON_JOBS).toHaveLength(45)
    expect(SEASON_JOBS.filter((j) => j.kind === "turn-on")).toHaveLength(36)
    expect(SEASON_JOBS.filter((j) => j.kind === "blowout")).toHaveLength(6)
    expect(SEASON_JOBS.filter((j) => !j.preference)).toHaveLength(3)
    expect([EARLY.label, MID.label, LATE.label]).toEqual(["Late April", "Early May", "Late May"])
    expect(EARLY.to < MID.from && MID.to < LATE.from).toBe(true)
    expect(new Set(SEASON_JOBS.map((j) => j.town)).size).toBe(6)
  })
})

describe("the worklist model", () => {
  it("groups by Preference in calendar order with the jobs that have none first, and folds a season that opens more than a month away", () => {
    const groups = groupJobs(SEASON_JOBS, "preference", SEASON_TODAY)
    expect(groups.map((g) => g.label)).toEqual([NO_PREFERENCE, "Late April", "Early May", "Late May", "Early October", "Mid October", "Early November"])
    expect(groups.map((g) => g.far)).toEqual([false, false, false, false, true, true, true])
    const early = groups[1]!.jobs
    expect(early.map((j) => j.town)).toEqual([...early.map((j) => j.town)].sort())
    expect(groups.reduce((n, g) => n + g.jobs.length, 0)).toBe(45)
  })
  it("groups by town A to Z, each town by Preference date then name, never folded", () => {
    const groups = groupJobs(SEASON_JOBS, "town", SEASON_TODAY)
    expect(groups.map((g) => g.label)).toEqual(["Broomfield", "Erie", "Firestone", "Lafayette", "Longmont", "Louisville"])
    expect(groups.every((g) => !g.far && !g.preference)).toBe(true)
    const erie = groups[1]!.jobs.map((j) => j.preference?.from ?? "")
    expect(erie).toEqual([...erie].sort())
    expect(erie[0]).toBe("")
  })
  it("filters by service, town and Preference together, and searches the name and the street", () => {
    expect(isFiltered(NO_FILTERS)).toBe(false)
    expect(filterJobs(SEASON_JOBS, NO_FILTERS)).toHaveLength(45)
    const erieMid = filterJobs(SEASON_JOBS, { ...NO_FILTERS, town: ["Erie"], preference: ["Early May"] })
    expect(erieMid.every((j) => j.town === "Erie" && j.preference?.label === "Early May")).toBe(true)
    expect(erieMid.length).toBeGreaterThan(0)
    expect(filterJobs(SEASON_JOBS, { ...NO_FILTERS, preference: [NO_PREFERENCE] })).toHaveLength(3)
    expect(filterJobs(SEASON_JOBS, { ...NO_FILTERS, query: "briggs" }).map((j) => j.customer)).toEqual(["Andrea Dalton", "Andrea Dalton"])
    expect(filterJobs(SEASON_JOBS, { ...NO_FILTERS, query: " dalton ", service: ["Fall blowout"] })).toHaveLength(1)
  })
  it("offers each filter's choices with their counts, Preferences in calendar order after No Preference", () => {
    const o = filterOptions(SEASON_JOBS)
    expect(o.preference.map((x) => x.label)).toEqual([NO_PREFERENCE, "Late April", "Early May", "Late May", "Early October", "Mid October", "Early November"])
    expect(o.town.map((x) => x.label)).toEqual(["Broomfield", "Erie", "Firestone", "Lafayette", "Longmont", "Louisville"])
    expect(o.service.reduce((n, x) => n + x.count, 0)).toBe(45)
  })
  it("says which days on screen are inside a Preference", () => {
    expect(daysInPreference([EARLY.from, MID.from], EARLY)).toEqual([EARLY.from])
    expect(daysInPreference([SEASON_TODAY], EARLY)).toEqual([])
  })
})

// A pass that carries on: next year's turn-on and blowout wait beside this year's (the owner's live list, Dec 26 2026: "Early May" twice, "Mid November" twice).
const NEXT_YEAR = SEASON_JOBS.filter((j) => j.preference).slice(0, 2).map((j) => {
  const next = (iso: string) => `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`
  return { ...j, id: `${j.id}-next`, preference: { ...j.preference!, from: next(j.preference!.from), to: next(j.preference!.to), opens: next(j.preference!.opens) } }
})

describe("two seasons in one list", () => {
  it("names the year on every Preference, so one label is one group", () => {
    const jobs = withSeasonYears([...SEASON_JOBS, ...NEXT_YEAR])
    const labels = groupJobs(jobs, "preference", SEASON_TODAY).map((g) => g.label)
    expect(new Set(labels).size).toBe(labels.length)
    expect(labels).toEqual([NO_PREFERENCE, "Late April 2027", "Early May 2027", "Late May 2027", "Early October 2027", "Mid October 2027", "Early November 2027", "Late April 2028", "Early May 2028"])
    // the filter offers the same words, one choice per group
    expect(filterOptions(jobs).preference.map((x) => x.label)).toEqual(labels)
    expect(filterJobs(jobs, { ...NO_FILTERS, preference: ["Early May 2028"] }).map((j) => j.id)).toEqual(["t-1-next"])
  })
  it("leaves a list of one season in the plain words, and never touches a job with no Preference", () => {
    expect(withSeasonYears(SEASON_JOBS)).toBe(SEASON_JOBS)
    expect(withSeasonYears([...SEASON_JOBS, ...NEXT_YEAR]).filter((j) => !j.preference)).toHaveLength(3)
  })
  it("draws each heading once in the panel", () => {
    stub(true)
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={[...SEASON_JOBS, ...NEXT_YEAR]} onSchedule={() => {}} worklist={{ today: SEASON_TODAY }} />)
    expect(screen.getAllByRole("button", { name: /^Early May 2027/ })).toHaveLength(1)
    expect(screen.getAllByRole("button", { name: /^Early May 2028/ })).toHaveLength(1)
    expect(screen.queryByRole("button", { name: /^Early May ·/ })).toBeNull()
  })
})

describe("folding", () => {
  it("in December, months before the season, a long list keeps the next season open and folds the ones after it", () => {
    const groups = groupJobs(SEASON_JOBS, "preference", "2026-12-26")
    expect(groups.map((g) => g.far)).toEqual([false, false, false, false, true, true, true])
  })
  it("folds nothing in a list of twelve or fewer", () => {
    const twelve = [...SEASON_JOBS.filter((j) => j.kind === "blowout"), ...SEASON_JOBS.filter((j) => j.kind === "turn-on").slice(0, 6)]
    expect(twelve).toHaveLength(12)
    expect(groupJobs(twelve, "preference", SEASON_TODAY).some((g) => g.far)).toBe(false)
    expect(groupJobs([...twelve, SEASON_JOBS[10]!], "preference", SEASON_TODAY).some((g) => g.far)).toBe(true)
  })
})

describe("UnscheduledPanel as a worklist", () => {
  const panel = (over: Partial<Parameters<typeof UnscheduledPanel>[0]> = {}) => render(<UnscheduledPanel open onOpenChange={() => {}} jobs={SEASON_JOBS} onSchedule={() => {}} worklist={{ today: SEASON_TODAY }} {...over} />)

  it("shows the groups with October folded, no sort and no Schedule all", () => {
    stub(true)
    panel()
    expect(screen.getByRole("complementary", { name: "Unscheduled (45)" })).toBeInTheDocument()
    expect(rows()).toHaveLength(39)
    expect(screen.getByRole("button", { name: /^Early October/ })).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("radio", { name: "Oldest" })).toBeNull()
    expect(screen.queryByRole("button", { name: /^Schedule all/ })).toBeNull()
    expect(screen.getByRole("radiogroup", { name: "Group by" })).toBeInTheDocument()
  })
  it("opens a folded group, and folds an open one", async () => {
    stub(true)
    panel()
    await userEvent.click(screen.getByRole("button", { name: /^Early October/ }))
    expect(rows()).toHaveLength(41)
    await userEvent.click(screen.getByRole("button", { name: /^No preference/ }))
    expect(rows()).toHaveLength(38)
  })
  it("groups by town with the Preference as a chip on the row", async () => {
    stub(true)
    panel()
    expect(document.querySelector('[data-slot="preference-chip"]')).toBeNull()
    await userEvent.click(screen.getByRole("radio", { name: "Town" }))
    expect(rows()).toHaveLength(45)
    expect(document.querySelectorAll('[data-slot="preference-chip"]')).toHaveLength(42)
    expect(within(rows()[0] as HTMLElement).getByText("Preference:", { exact: false })).toBeInTheDocument()
  })
  it("searches, says how many are left, tells the host which, and clears", async () => {
    stub(true)
    const onFiltered = vi.fn()
    panel({ worklist: { today: SEASON_TODAY, onFiltered } })
    expect(onFiltered).toHaveBeenLastCalledWith(null)
    await userEvent.type(screen.getByRole("searchbox", { name: "Search by name or street" }), "Dalton")
    expect(screen.getByText("2 of 45")).toBeInTheDocument()
    // a filter is a question about every group: the folded October group opens to answer it
    expect(rows()).toHaveLength(2)
    expect(onFiltered).toHaveBeenLastCalledWith(["t-1", "b-1"])
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(rows()).toHaveLength(39)
    expect(onFiltered).toHaveBeenLastCalledWith(null)
  })
  it("says nothing matches, with Clear filters", async () => {
    stub(true)
    panel({ worklist: { today: SEASON_TODAY, defaultFilters: { query: "Zimmer" } } })
    expect(screen.getByText("No visits match.")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(rows()).toHaveLength(39)
  })
  it("offers the way to a Preference's week on its heading only when the host gives one", async () => {
    stub(true)
    const go = vi.fn()
    panel({ worklist: { today: SEASON_TODAY, weekOf: (p) => (p.label === "Early May" ? { label: "Week of May 3", go } : null) } })
    const links = screen.getAllByRole("button", { name: /^Week of / })
    expect(links).toHaveLength(1)
    await userEvent.click(links[0]!)
    expect(go).toHaveBeenCalledOnce()
  })
  it("says what the list is under its heading, and shows each customer with the street and town", () => {
    stub(true)
    panel()
    expect(screen.getByText("Visits waiting for a day.")).toBeInTheDocument()
    const row = screen.getByRole("button", { name: "Schedule Andrea Dalton" }).closest("li")!
    expect(within(row as HTMLElement).getByText("480 Briggs St, Erie")).toBeInTheDocument()
    expect(within(row as HTMLElement).getByText("Spring turn-on · 1 h")).toBeInTheDocument()
  })
  it("shows the street with its number when the host gives one, and the town alone when there is no street", () => {
    stub(true)
    const [a, b] = SEASON_JOBS
    panel({ jobs: [{ ...a!, street: "Briggs St", address: "480 Briggs St" }, { ...b!, street: b!.customer }] })
    expect(screen.getByText("480 Briggs St, Erie")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: `Schedule ${b!.customer}` }).closest("li")!.querySelector('[data-slot="row-where"]')).toHaveTextContent(/^Erie$/)
  })
  it("folds nothing in a short list, however far off its seasons are: every customer is on screen", () => {
    stub(true)
    const eight = [...SEASON_JOBS.filter((j) => j.preference).slice(0, 4), ...SEASON_JOBS.filter((j) => j.kind === "blowout").slice(0, 3), SEASON_JOBS.find((j) => !j.preference)!]
    panel({ jobs: eight, worklist: { today: "2026-12-26" } })
    expect(rows()).toHaveLength(8)
    expect(document.querySelectorAll('[data-slot="worklist-group-head"] button[aria-expanded="false"]')).toHaveLength(0)
  })
  it("keeps a short list of one-off jobs plain: no controls and no heading", () => {
    stub(true)
    panel({ jobs: SEASON_JOBS.filter((j) => !j.preference) })
    expect(rows()).toHaveLength(3)
    expect(screen.queryByRole("searchbox")).toBeNull()
    expect(document.querySelector('[data-slot="worklist-group-head"]')).toBeNull()
  })
  it("is the same list in the phone's bottom sheet", () => {
    stub(false)
    panel()
    expect(screen.getByRole("dialog", { name: "Unscheduled (45)" })).toHaveAttribute("data-mode", "sheet")
    expect(rows()).toHaveLength(39)
  })
})
