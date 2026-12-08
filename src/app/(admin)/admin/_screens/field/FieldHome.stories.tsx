import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent } from "storybook/test"
import { minutesAt, myDay } from "./field-model"
import { NOW, RYAN_STOPS, TODAY } from "./field-fixture"
import { FieldHome } from "./FieldHome"
import { FieldTeam } from "./FieldTeam"
import type { TeamRow } from "./team-model"

// Ryan's Home with a team of 1, 3, 8 and 25 other people: one summary line always, the three who most need him, and Everyone (the full list, late first) only when there are more than three. Names are stand-ins for a bigger team
// than the sample world has (the snapshot has two people); the stops, money and Needs action are the app's own.
const ME: TeamRow = { id: "me", name: "Ryan Garner", done: 2, total: 5, late: 0, me: true, next: { time: "11:45 am", street: "792 Cherry Ave", active: false } }
const team = (n: number): TeamRow[] => [ME, ...Array.from({ length: n }, (_, i) => ({ id: `t${i}`, name: `Tech ${i + 2}`, done: (i * 3) % 7, total: 7, late: i % 5 === 0 ? 2 : i % 4 === 0 ? 1 : 0, next: { time: "1 pm", street: `${100 + i} Main St`, active: i === 1 } }))]
const meta = { title: "Admin/Tech view/Home (team size)", component: FieldHome, parameters: { layout: "fullscreen", fieldFrame: false }, args: { role: "admin", title: "Good morning, Ryan", day: myDay(RYAN_STOPS, TODAY), now: minutesAt(NOW), money: [{ label: "Today", value: "$1,050" }, { label: "Done", value: "$95" }, { label: "Ahead", value: "$955" }, { label: "Unpaid", value: "$0" }], team: team(1), needRows: [], counts: { late: 1, ahead: 3, done: 1 }, sent: [], who: "Ryan", onOpen: fn(), onMyWay: fn(async () => ({ ok: true as const })), onPerson: fn(), onEveryone: fn(), onNeeds: fn(), onSchedule: fn() } } satisfies Meta<typeof FieldHome>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

const peopleRows = (el: Element) => Array.from(el.querySelectorAll('[data-slot="field-home-people"] li'))

export const OnePerson: Story = { ...phone, play: async ({ canvas, canvasElement }) => { await expect(peopleRows(canvasElement)).toHaveLength(2); await expect(peopleRows(canvasElement)[0]!.textContent).toContain("Ryan Garner"); await expect(canvas.queryByRole("button", { name: "Everyone" })).toBeNull() } }
export const ThreePeople: Story = { ...phone, args: { team: team(3) }, play: async ({ canvas, canvasElement }) => { await expect(peopleRows(canvasElement)).toHaveLength(4); await expect(canvas.queryByRole("button", { name: "Everyone" })).toBeNull() } }
export const EightPeople: Story = { ...phone, args: { team: team(8) }, play: async ({ canvas, canvasElement }) => { await expect(peopleRows(canvasElement)).toHaveLength(4); await expect(canvas.getByRole("button", { name: "Everyone" })).toBeInTheDocument() } }
export const TwentyFivePeople: Story = {
  ...phone,
  args: { team: team(25) },
  play: async ({ canvas, canvasElement, args }) => {
    const rows = peopleRows(canvasElement)
    await expect(rows).toHaveLength(4)
    await expect(rows[0]!.textContent).toContain("Ryan Garner")
    await expect(rows[1]!.textContent).toContain("late")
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
    await expect(rows).toHaveLength(26)
    await expect(rows[0]!.textContent).toContain("Ryan Garner")
    await expect(rows[1]!.textContent).toContain("late")
  },
}
