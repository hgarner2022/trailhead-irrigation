import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { fn } from "storybook/test"
import { MapPlaceCard } from "./MapPlaceCard"
import type { UnscheduledJob } from "./scheduler-panels-types"

// What a press on a waiting circle shows (proposed, docs/plans/2026-12-31-schedule-map.md). It sits over the foot of the map.
const job = (id: string, customer: string, service: string, length: string, preference: string): UnscheduledJob => ({
  id, customer, service, length, town: "Erie", address: "480 Briggs St", addedOn: "2026-12-01",
  preference: { label: preference, from: "2027-05-01", to: "2027-05-15", opens: "2027-04-15" },
})

const meta = {
  title: "Blocks/Scheduler/MapPlaceCard",
  component: MapPlaceCard,
  args: {
    onSchedule: fn(),
    onClose: fn(),
    jobs: [job("a", "Andrea Dalton", "Spring turn-on", "1 h", "Early May 2027"), job("b", "Andrea Dalton", "Fall blowout", "30 min", "Mid October 2027")],
  },
  decorators: [(Story) => <div className="relative h-96 bg-stone"><Story /></div>],
} satisfies Meta<typeof MapPlaceCard>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
/** Two customers at one address: each row says whose it is. */
export const TwoCustomers: Story = { args: { jobs: [job("a", "Andrea Dalton", "Spring turn-on", "1 h", "Early May 2027"), job("c", "Nick Larson", "Fall blowout", "30 min", "Mid October 2027")] } }
