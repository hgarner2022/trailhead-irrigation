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
    await expect(p.queryByRole("button", { name: `Go to ${shortDate(OPENING_WEEK)}` })).toBeNull()
    await expect(p.getAllByRole("button", { name: /^Go to / }).length).toBeGreaterThan(0)
  },
}
/** On a phone the sheet covers the calendar, so there is nothing to mark: a Preference's heading goes to its week and the sheet steps aside. */
export const RowHoveredPhone: Story = {
  ...phone(RowHovered),
  name: "A Preference's week, phone",
  args: {},
  play: async () => {
    const p = await panel()
    await userEvent.click((await p.findAllByRole("button", { name: /^Go to / }))[0]!)
    await waitFor(() => expect(body().queryByRole("dialog", { name: /^Unscheduled/ })).toBeNull())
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
