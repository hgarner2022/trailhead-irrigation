import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { DesignShell } from "./DesignShell"
import { SchedulePrototype } from "./SchedulePrototype"
import { seasonWorld } from "./schedule-season-world"
import { addDays } from "@/lib/admin/calendar"
import { shortDate } from "@/lib/admin/format"
import { SEASON_JOBS, SEASON_TODAY, seasonPreference } from "@/components/blocks/unscheduled-season-fixture"
import { pickDay } from "@/components/blocks/day-calendar-kit"
import { AARON_ID, RYAN_ID } from "@/lib/admin/fixtures/world"

// A season of Season Pass visits with no day (docs/plans/2026-12-15-season-scheduling-research.md; the design of Dec 15 2026). Today is Monday, April 5, 2027: 36 spring turn-ons with their
// Preference, 6 fall blowouts whose season is months off, and 3 one-off jobs wait in Unscheduled, beside two partly booked weeks. The list is a worklist: search, the Service, Town and Preference
// filters, and Group by Preference or Town; a far season starts folded; a row hovered marks the days its customer asked for on the week; Schedule opens the one Schedule dialog on the row's
// Recommended time, inside the Preference. The person decides every visit: there is no Schedule all. Each state at 1440 and at 375 (the list is the bottom sheet). Nothing is sent or saved.

const WIDE = { viewport: { value: "wide", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }

const meta = {
  title: "Screens/Schedule prototype/Season of pass visits",
  component: SchedulePrototype,
  parameters: { layout: "fullscreen" },
  globals: WIDE,
  args: { world: seasonWorld(), panels: { unscheduled: true }, toastSeconds: 0 },
  render: (args) => (
    <DesignShell current="schedule">
      <SchedulePrototype {...args} />
    </DesignShell>
  ),
} satisfies Meta<typeof SchedulePrototype>
export default meta
type Story = StoryObj<typeof meta>

const body = () => within(document.body)
const phone = (s: Story): Story => ({ ...s, name: `${s.name ?? ""}, phone`, globals: PHONE })
/** The panel: an aside beside the week on a laptop, a sheet from the bottom on a phone. */
const panel = async () => within(await body().findByRole("complementary", { name: /^Unscheduled/ }).catch(async () => await body().findByRole("dialog", { name: /^Unscheduled/ })))
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="unscheduled-row"]')]
const EARLY = seasonPreference("turn-on", "earlier")
const MID = seasonPreference("turn-on", "recommended")
const count = (label: string) => SEASON_JOBS.filter((j) => j.preference?.label === label).length
/** The Monday of the week the season opens in: its Thursday and Friday are the first days of the early Preference. */
const OPENING_WEEK = addDays(SEASON_TODAY, 7)

/** The week of today with Unscheduled open: the one-off jobs first, then each Preference in calendar order; October is folded; no Schedule all. */
export const ByPreference: Story = {
  name: "Week, Unscheduled grouped by Preference",
  play: async () => {
    const p = await panel()
    await expect(await p.findByRole("heading", { name: "Unscheduled (45)" })).toBeInTheDocument()
    const heads = [...document.querySelectorAll('[data-slot="worklist-group"]')].map((g) => g.getAttribute("aria-label"))
    await expect(heads.slice(0, 4)).toEqual(["No preference", EARLY.label, MID.label, seasonPreference("turn-on", "later").label])
    await expect(p.getByRole("button", { name: `${EARLY.label} ${count(EARLY.label)} visits` })).toHaveAttribute("aria-expanded", "true")
    const october = seasonPreference("blowout", "earlier").label
    await expect(p.getByRole("button", { name: new RegExp(`^${october}`) })).toHaveAttribute("aria-expanded", "false")
    // the 36 turn-ons and the 3 one-off jobs are in view; the 6 blowouts wait folded
    await expect(rows()).toHaveLength(39)
    await expect(p.getAllByText(/^Recommended: /).length).toBeGreaterThan(30)
    await expect(p.queryByText(/^Suggested/)).toBeNull()
    await expect(body().queryByRole("button", { name: /^Schedule all/ })).toBeNull()
    await expect(p.queryByRole("radio", { name: "Oldest" })).toBeNull()
  },
}
export const ByPreferencePhone: Story = phone(ByPreference)

/** One town and one Preference: "5 of 45", only those rows, and the map (opened beside it) shows only their pins. */
export const Filtered: Story = {
  name: "Filtered to one town and one Preference",
  args: { panels: { unscheduled: true, map: true }, worklist: { filters: { town: ["Erie"], preference: [MID.label] } } },
  play: async () => {
    const p = await panel()
    const n = SEASON_JOBS.filter((j) => j.town === "Erie" && j.preference?.label === MID.label).length
    await expect(await p.findByText(`${n} of 45`)).toBeInTheDocument()
    await expect(rows()).toHaveLength(n)
    await expect(p.getByRole("button", { name: "Town, 1 chosen" })).toBeInTheDocument()
    await expect(p.getByRole("button", { name: "Preference, 1 chosen" })).toBeInTheDocument()
    await expect(p.getByRole("button", { name: "Clear filters" })).toBeInTheDocument()
  },
}
export const FilteredPhone: Story = { ...phone(Filtered), args: { panels: { unscheduled: true }, worklist: { filters: { town: ["Erie"], preference: [MID.label] } } } }

/** Grouped by town, A to Z: the Preference rides on each row as a quiet chip, earliest first. */
export const ByTown: Story = {
  name: "Grouped by Town",
  args: { worklist: { groupBy: "town" } },
  play: async () => {
    const p = await panel()
    await expect(await p.findByRole("radio", { name: "Town" })).toHaveAttribute("aria-checked", "true")
    const heads = [...document.querySelectorAll('[data-slot="worklist-group"]')].map((g) => g.getAttribute("aria-label"))
    await expect(heads).toEqual(["Broomfield", "Erie", "Firestone", "Lafayette", "Longmont", "Louisville"])
    await expect(rows()).toHaveLength(45)
    await expect(document.querySelectorAll('[data-slot="preference-chip"]')).toHaveLength(42)
  },
}
export const ByTownPhone: Story = phone(ByTown)

/** The week the season opens in. The pointer is on a row whose customer asked for the early part of the season: that week's Thursday and Friday carry the mark. */
export const RowHovered: Story = {
  name: "A row hovered, its Preference days marked on the week",
  args: { day: OPENING_WEEK },
  play: async () => {
    const p = await panel()
    const row = (await p.findByRole("button", { name: "Schedule Marcus Bell" })).closest<HTMLElement>('[data-slot="unscheduled-row"]')!
    await userEvent.hover(row)
    await waitFor(() => expect(document.querySelectorAll('[data-slot="day-mark"]')).toHaveLength(2))
    await expect(document.querySelector('[data-slot="day-mark"]')).toHaveTextContent(`Preference: ${EARLY.label}`)
    // the mark is the navy chip and line, never today's orange and tint
    await expect(document.querySelector('[data-slot="day-mark"]')).toHaveAttribute("title", `Preference: ${EARLY.label}`)
    // the week on screen holds days of the early Preference, so its heading offers no way to another week; the next Preference's does
    await expect(p.queryByRole("button", { name: `Week of ${shortDate(OPENING_WEEK)}` })).toBeNull()
    await expect(p.getAllByRole("button", { name: /^Week of / }).length).toBeGreaterThan(0)
  },
}
/** On a phone the sheet covers the calendar, so there is nothing to mark and no link to a week: every row's Schedule is the one action. */
export const RowHoveredPhone: Story = {
  ...phone(RowHovered),
  name: "No link to a week, phone",
  args: {},
  play: async () => {
    const p = await panel()
    await expect(await p.findByRole("button", { name: "Schedule Marcus Bell" })).toBeInTheDocument()
    await expect(p.queryByRole("button", { name: /^(Week of|Go to) / })).toBeNull()
  },
}

/** A press on a group's link: the calendar goes to the first week that shows the Preference's days, and its title reads the link's own words. */
export const WeekLink: Story = {
  name: "A Preference's week, from its heading",
  play: async () => {
    const p = await panel()
    const link = (await p.findAllByRole("button", { name: /^Week of / }))[0]!
    const words = link.textContent!.trim()
    await userEvent.click(link)
    await waitFor(() => expect(document.querySelector('[data-slot="schedule-range"]')).toHaveTextContent(words))
  },
}

/** What the owner saw on Dec 26 2026, as it reads now: eight visits months before their seasons, two seasons of the same pass. Every customer is on screen, each Preference says its year, nothing is folded. */
const DECEMBER = "2026-12-26"
const eightWaiting = () => {
  const next = (iso: string) => `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`
  const pass = [SEASON_JOBS.find((j) => j.kind === "turn-on" && j.preference?.label === MID.label)!, ...SEASON_JOBS.filter((j) => j.kind === "blowout").slice(0, 2)]
  const again = pass.map((j) => ({ ...j, id: `${j.id}-next`, preference: { ...j.preference!, from: next(j.preference!.from), to: next(j.preference!.to), opens: next(j.preference!.opens) } }))
  const world = seasonWorld()
  return { ...world, today: DECEMBER, now: { day: DECEMBER, minutes: 9 * 60 }, visits: [], unscheduled: [SEASON_JOBS.find((j) => !j.preference)!, ...pass, SEASON_JOBS.filter((j) => j.kind === "turn-on" && j.preference?.label === MID.label)[1]!, ...again] }
}
export const EightWaiting: Story = {
  name: "Eight waiting in December, two seasons",
  args: { world: eightWaiting(), day: DECEMBER },
  play: async () => {
    const p = await panel()
    await expect(await p.findByRole("heading", { name: "Unscheduled (8)" })).toBeInTheDocument()
    await expect(p.getByText("Visits waiting for a day.")).toBeInTheDocument()
    await expect(rows()).toHaveLength(8)
    const heads = [...document.querySelectorAll('[data-slot="worklist-group"]')].map((g) => g.getAttribute("aria-label"))
    await expect(new Set(heads).size).toBe(heads.length)
    await expect(heads.filter((h) => h?.startsWith(MID.label))).toEqual([`${MID.label} 2027`, `${MID.label} 2028`])
  },
}
export const EightWaitingPhone: Story = phone(EightWaiting)

/** Map on: from 1280 the map stands in the calendar's place at the calendar's size, the list beside it; the waiting visits are hollow pins. On a phone the map is its own sheet. */
export const MapLarge: Story = {
  name: "Map in the calendar's place",
  args: { panels: { unscheduled: true, map: true }, day: OPENING_WEEK },
  play: async () => {
    await panel()
    const stage = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[data-slot="schedule-map-stage"]')
      if (!el) throw new Error("no map stage")
      return el
    })
    await expect(within(stage).getByRole("heading", { name: /^Map, / })).toBeInTheDocument()
    await expect(document.querySelector('[data-slot="time-grid"]')).toBeNull()
    await expect(stage.getBoundingClientRect().width).toBeGreaterThan(600)
    // no week is on screen, so no heading offers the way to one
    await expect(body().queryByRole("button", { name: /^Week of / })).toBeNull()
  },
}
/** Closing the map brings the calendar back, the list still beside it. */
export const MapClosed: Story = {
  name: "Map closed, the calendar is back",
  args: MapLarge.args,
  play: async () => {
    const stage = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[data-slot="schedule-map-stage"]')
      if (!el) throw new Error("no map stage")
      return el
    })
    await userEvent.click(await within(stage).findByRole("button", { name: "Close panel" }))
    await waitFor(() => expect(document.querySelector('[data-slot="time-grid"]')).not.toBeNull())
    await expect(rows().length).toBeGreaterThan(0)
  },
}
export const MapLargePhone: Story = {
  ...phone(MapLarge),
  args: { panels: { map: true }, day: OPENING_WEEK },
  play: async () => {
    await expect(await body().findByRole("dialog", { name: /^Map, / })).toBeInTheDocument()
  },
}

/** Schedule on a pass row: the dialog says the Preference under its title line and opens on the row's Recommended time, a day inside the Preference. */
export const DialogFromPassRow: Story = {
  name: "Schedule dialog from a pass row",
  play: async () => {
    const p = await panel()
    await userEvent.click(await p.findByRole("button", { name: "Schedule Andrea Dalton" }))
    const dialog = within(await body().findByRole("dialog", { name: "Schedule visit" }))
    await expect(dialog.getByText(MID.label)).toBeInTheDocument()
    await expect(document.querySelector('[data-slot="schedule-preference"]')).toHaveTextContent(`Preference: ${MID.label}`)
    await expect(await within(await dialog.findByRole("radiogroup", { name: "Openings" })).findAllByRole("radio", { checked: true })).toHaveLength(1)
  },
}
export const DialogFromPassRowPhone: Story = phone(DialogFromPassRow)

/** A search nobody matches: the list's own no-match words, with Clear filters. */
export const NoMatch: Story = {
  name: "No match",
  args: { worklist: { filters: { query: "Zimmer" } } },
  play: async () => {
    const p = await panel()
    await expect(await p.findByText("No visits match.")).toBeInTheDocument()
    await expect(p.getByRole("button", { name: "Clear filters" })).toBeInTheDocument()
    await expect(rows()).toHaveLength(0)
  },
}
export const NoMatchPhone: Story = phone(NoMatch)

/** Another day, and a day the customer did not ask for: it can be picked, and a quiet note says so under the times. */
export const DialogOutsidePreference: Story = {
  name: "Schedule dialog, a day outside the Preference",
  play: async () => {
    const p = await panel()
    await userEvent.click(await p.findByRole("button", { name: "Schedule Andrea Dalton" }))
    const dialog = within(await body().findByRole("dialog", { name: "Schedule visit" }))
    await expect(dialog.queryByText("Outside the preference.")).toBeNull()
    await userEvent.click(await dialog.findByRole("button", { name: "Another day" }))
    await pickDay(dialog, userEvent, addDays(SEASON_TODAY, 3))
    const note = await dialog.findByText("Outside the preference.")
    await expect(note).toBeInTheDocument()
    note.scrollIntoView({ block: "center" })
  },
}
export const DialogOutsidePreferencePhone: Story = phone(DialogOutsidePreference)

/** Both people are off for every day of the early Preference. Its rows carry no Recommended time, and the dialog says why its times are other days. */
const offAllEarly = (() => {
  const out: { id: string; personId: string; day: string; start: null; end: null }[] = []
  for (let d = EARLY.from; d <= EARLY.to; d = addDays(d, 1)) for (const personId of [RYAN_ID, AARON_ID]) out.push({ id: `off-${personId}-${d}`, personId, day: d, start: null, end: null })
  return out
})()
export const DialogPreferenceFull: Story = {
  name: "Schedule dialog, no open time in the Preference",
  args: { state: { timeOff: offAllEarly } },
  play: async () => {
    const p = await panel()
    const button = await p.findByRole("button", { name: "Schedule Marcus Bell" })
    await expect(within(button.closest<HTMLElement>('[data-slot="unscheduled-row"]')!).queryByText(/^Recommended: /)).toBeNull()
    await userEvent.click(button)
    const dialog = within(await body().findByRole("dialog", { name: "Schedule visit" }))
    await expect(document.querySelector('[data-slot="schedule-preference"]')).toHaveTextContent(`Preference: ${EARLY.label}. No open time in the preference.`)
    await expect((await within(await dialog.findByRole("radiogroup", { name: "Openings" })).findAllByRole("radio")).length).toBeGreaterThan(0)
    await expect(dialog.queryByText("Outside the preference.")).toBeNull()
  },
}
export const DialogPreferenceFullPhone: Story = phone(DialogPreferenceFull)
