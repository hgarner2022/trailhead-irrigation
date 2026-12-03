import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent } from "storybook/test"
import { minutesAt, myDay } from "./field-model"
import { NOW, STOPS, TODAY } from "./field-fixture"
import { FieldHome } from "./FieldHome"
import { FieldTeam } from "./FieldTeam"
import type { TeamRow } from "./team-model"

// Ryan's Home with a team of 1, 3, 8 and 25 other people: one summary line always, the three who most need him, and Everyone (the full list, late first) only when there are more than three. Names are stand-ins for a bigger team
// than the sample world has (the snapshot has two people); the stops, money and Needs action are the app's own.
const team = (n: number): TeamRow[] => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, name: `Tech ${i + 2}`, done: (i * 3) % 7, total: 7, late: i % 5 === 0 ? 2 : i % 4 === 0 ? 1 : 0 }))
const meta = { title: "Admin/Tech view/Home (team size)", component: FieldHome, parameters: { layout: "fullscreen", fieldFrame: false }, args: { day: myDay(STOPS, TODAY), now: minutesAt(NOW), money: [{ label: "Today", value: "$1,050" }, { label: "Done", value: "$95" }, { label: "Ahead", value: "$955" }, { label: "Unpaid", value: "$0" }], team: team(1), needRows: [], counts: { late: 1, ahead: 3, done: 1 }, sent: [], who: "Ryan", onOpen: fn(), onMyWay: fn(async () => ({ ok: true as const })), onPerson: fn(), onEveryone: fn(), onNeeds: fn(), onOpenNeed: fn(), onSchedule: fn() } } satisfies Meta<typeof FieldHome>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

export const OnePerson: Story = { ...phone, play: async ({ canvas }) => { await expect(canvas.getByText(/^2 people, /)).toBeInTheDocument(); await expect(canvas.queryByRole("button", { name: "Everyone" })).toBeNull() } }
export const ThreePeople: Story = { ...phone, args: { team: team(3) }, play: async ({ canvas }) => { await expect(canvas.getByText(/^4 people, /)).toBeInTheDocument(); await expect(canvas.queryByRole("button", { name: "Everyone" })).toBeNull() } }
export const EightPeople: Story = { ...phone, args: { team: team(8) }, play: async ({ canvas, canvasElement }) => { await expect(canvas.getByText(/^9 people, /)).toBeInTheDocument(); await expect(canvasElement.querySelectorAll('[data-slot="field-home-people"] li')).toHaveLength(3); await expect(canvas.getByRole("button", { name: "Everyone" })).toBeInTheDocument() } }
export const TwentyFivePeople: Story = {
  ...phone,
  args: { team: team(25) },
  play: async ({ canvas, canvasElement, args }) => {
    await expect(canvas.getByText(/^26 people, /)).toBeInTheDocument()
    const rows = canvasElement.querySelectorAll('[data-slot="field-home-people"] li')
    await expect(rows).toHaveLength(3)
    await expect(rows[0]!.textContent).toContain("late")
    await userEvent.click(canvas.getByRole("button", { name: "Everyone" }))
    await expect(args.onEveryone).toHaveBeenCalled()
  },
}
/** The full list behind Everyone: all 25, the late first. */
export const EveryoneList: Story = {
  ...phone,
  render: () => <FieldTeam team={team(25)} onPerson={fn()} onBack={fn()} />,
  play: async ({ canvasElement }) => {
    const rows = Array.from(canvasElement.querySelectorAll('[data-slot="field-team"] li'))
    await expect(rows).toHaveLength(25)
    await expect(rows[0]!.textContent).toContain("late")
    await expect(rows.at(-1)!.textContent).not.toContain("late")
  },
}
