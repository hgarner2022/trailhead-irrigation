import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { fn, userEvent, within } from "storybook/test"
import { MapPanel, type MapPanelProps } from "./MapPanel"
import type { UnscheduledJob } from "./scheduler-panels-types"
import { PEOPLE, STOPS, UNSCHEDULED } from "./scheduler-panels-fixtures"

// The map beside the week. The tiles come from OpenFreeMap over the network; where there is no WebGL (some headless browsers) DayMap shows its own fallback, and the chips and the panel still render.
// Each state has a 1280 story and a 375 twin (a sheet from the bottom).
const LAPTOP = { viewport: { value: "laptop", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }

function Docked(args: MapPanelProps) {
  const [open, setOpen] = useState(true)
  return (
    <div className="flex h-[640px] bg-background">
      <div className="min-w-0 flex-1 p-6 text-sm text-muted-foreground">The week</div>
      <MapPanel {...args} open={open} onOpenChange={setOpen} />
    </div>
  )
}

const meta = {
  title: "Blocks/Scheduler/MapPanel",
  component: MapPanel,
  parameters: { layout: "fullscreen" },
  globals: LAPTOP,
  args: { open: true, onOpenChange: () => {}, stops: STOPS, people: PEOPLE, day: "Tue, Nov 24", onHover: fn(), onSelect: fn() },
  render: (args) => <Docked {...args} />,
} satisfies Meta<typeof MapPanel>
export default meta
type Story = StoryObj<typeof meta>

/** Two people, each in their own colour, with the People control. */
export const Default: Story = {}
export const Phone: Story = { globals: PHONE }

/** No visits on the day. */
export const Empty: Story = { args: { stops: [] } }
export const EmptyPhone: Story = { ...Empty, globals: PHONE }

/** The Unscheduled panel is open: its jobs are hollow pins, with a chip of their own. */
export const WithUnscheduledPins: Story = { args: { unscheduled: UNSCHEDULED } }
export const WithUnscheduledPinsPhone: Story = { ...WithUnscheduledPins, globals: PHONE }

/** A pin lit from a row of the Unscheduled panel or a block on the week. */
export const PinLitFromOutside: Story = { args: { unscheduled: UNSCHEDULED, hoverId: "u-2" } }
export const StopLitFromOutside: Story = { args: { hoverId: "v-2" } }
export const StopLitFromOutsidePhone: Story = { ...StopLitFromOutside, globals: PHONE }

/** Only unscheduled jobs: the map frames them. */
export const OnlyUnscheduled: Story = { args: { stops: [], unscheduled: UNSCHEDULED } }

// ---- Proposed, for review (docs/plans/2026-12-31-schedule-map.md). Not on the live Schedule. ----
const at = (id: string, customer: string, address: string, service: string, length: string, lat: number, lng: number, preference?: string): UnscheduledJob => ({
  id, customer, address, service, length, town: "Erie", addedOn: "2026-12-01", lat, lng,
  preference: preference ? { label: preference, from: "2027-05-01", to: "2027-05-15", opens: "2027-04-15" } : undefined,
})
/** Ten waiting visits at four addresses, the shape of a winter week: no visits on the day, several jobs at one home. */
const WAITING: UnscheduledJob[] = [
  at("w1", "Andrea Dalton", "480 Briggs St", "Spring turn-on", "1 h", 40.0431, -105.0502, "Early May 2027"),
  at("w2", "Andrea Dalton", "480 Briggs St", "Fall blowout", "30 min", 40.0431, -105.0502, "Mid October 2027"),
  at("w3", "Andrea Dalton", "480 Briggs St", "Spring turn-on", "1 h", 40.0431, -105.0502, "Early May 2028"),
  at("w4", "Andrea Dalton", "480 Briggs St", "Fall blowout", "30 min", 40.0431, -105.0502, "Mid October 2028"),
  at("w5", "Nick Larson", "137 Morgan Cir", "Spring turn-on", "1 h", 40.0642, -105.0452, "Early May 2027"),
  at("w6", "Nick Larson", "137 Morgan Cir", "Fall blowout", "30 min", 40.0642, -105.0452, "Mid October 2027"),
  at("w7", "Gwen Aldridge", "954 Terry Ct", "Spring turn-on", "1 h", 40.0630, -105.0458, "Early May 2027"),
  at("w8", "Gwen Aldridge", "954 Terry Ct", "Fall blowout", "30 min", 40.0630, -105.0458, "Mid October 2027"),
  at("w9", "Sam Whitaker", "308 Austin Ave", "Repair", "1 h", 40.0636, -105.0395),
  at("w10", "Sam Whitaker", "308 Austin Ave", "Fall blowout", "30 min", 40.0636, -105.0395, "Mid October 2027"),
]
const proposed = { stops: [], unscheduled: WAITING, day: "Mon, Dec 21", large: true, peopleMenu: false, className: "w-full", onSchedule: fn() }
const Full = (args: MapPanelProps) => <div className="flex h-dvh bg-background"><MapPanel {...args} /></div>
const press: Story["play"] = async () => {
  const circle = await within(document.body).findByRole("button", { name: "Andrea Dalton, 4 unscheduled" }, { timeout: 8000 }).catch(() => null)
  if (circle) await userEvent.click(circle)
}

export const ProposedNames: Story = { args: proposed, render: Full }
export const ProposedNamesPhone: Story = { ...ProposedNames, globals: PHONE }
export const ProposedPressed: Story = { args: proposed, render: Full, play: press }
export const ProposedPressedPhone: Story = { ...ProposedPressed, globals: PHONE }
export const ProposedWithVisits: Story = { args: { ...proposed, stops: STOPS, day: "Tue, Nov 24", unscheduled: UNSCHEDULED }, render: Full }
export const ProposedWithVisitsPhone: Story = { ...ProposedWithVisits, globals: PHONE }
