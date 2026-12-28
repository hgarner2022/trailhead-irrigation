import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { jevFigures, type LoggedRow, type LoggedTime } from "@/lib/jev/report"
import { DesignShell } from "../DesignShell"
import { JevReport } from "./JevReport"

// The Jev report, a prototype (docs/JEV.md): sample questions, nothing fetched.

const meta = { title: "Admin/Jev report", parameters: { layout: "fullscreen", docs: { description: { component: "What Jev would have chosen beside what our rule chose, and what the office then booked. Staff only. Not on any route yet." } } } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

const time = (day: string, start: string, added: number, personId = "p1"): LoggedTime => ({ day, start, personId, added })
const booked = ({ day, start, personId }: LoggedTime) => ({ day, start, personId })
const asked = (id: string, createdAt: string, over: Partial<LoggedRow>): LoggedRow => ({
  runId: id, question: "day", mode: "shadow", answered: true, rule: null, jev: null, ms: 4200, createdAt: new Date(createdAt), town: "Erie", serviceKey: "repair", chosen: null, ...over,
})

const tue = time("2027-05-04", "09:30", 25)
const wed = time("2027-05-05", "11:00", 10)
const thu = time("2027-05-06", "13:00", 20)
const fri = time("2027-05-07", "08:30", 15)
const ROWS: LoggedRow[] = [
  asked("a", "2027-04-23T16:00:00Z", { question: "time", rule: tue, jev: wed, chosen: booked(wed) }),
  asked("b", "2027-04-22T18:00:00Z", { town: "Longmont", rule: thu, chosen: booked(thu) }),
  asked("c", "2027-04-22T17:00:00Z", { town: "Lafayette", rule: fri, jev: { ...fri, personId: "p2" }, chosen: booked(fri) }),
  asked("d", "2027-04-21T15:00:00Z", { question: "time", town: "Broomfield", rule: wed, answered: false }),
  asked("e", "2027-04-20T20:00:00Z", { town: "Louisville", rule: tue, jev: thu }),
]

const report = (rows: LoggedRow[], spentUsd: number) => (
  <DesignShell current="reports">
    <JevReport figures={jevFigures(rows)} people={{ p1: "Ryan", p2: "Tech" }} spentUsd={spentUsd} capUsd={5} mode="shadow" />
  </DesignShell>
)

export const Filled: Story = {
  name: "Filled",
  globals: laptop,
  render: () => report(ROWS, 1.2),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText("$1.20 of $5")).toBeInTheDocument()
    await expect(canvasElement.querySelector("[data-slot=jev-took]")?.textContent).toContain("Jev's time 1 time, our rule's time 1 time and another time 0 times")
    await expect(canvas.getByText("Jev had no answer 1 time.")).toBeInTheDocument()
    await expect(canvas.getByText("In all, Jev's times add 20 minutes less driving than our rule's.")).toBeInTheDocument()
    await expect(canvas.getAllByText("Not booked yet")).toHaveLength(2)
    await expect(canvas.getByText("No answer")).toBeInTheDocument()
  },
}
export const FilledPhone: Story = {
  name: "Filled, phone",
  globals: phone,
  render: () => report(ROWS, 1.2),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText("Jev: No answer")).toBeInTheDocument()
  },
}
export const Empty: Story = {
  name: "Empty",
  globals: laptop,
  render: () => report([], 0),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText("No questions yet.")).toBeInTheDocument()
  },
}
export const EmptyPhone: Story = { ...Empty, name: "Empty, phone", globals: phone }
