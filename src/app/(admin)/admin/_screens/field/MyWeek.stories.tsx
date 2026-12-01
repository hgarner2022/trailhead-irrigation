import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { useState } from "react"
import { expect, fn, userEvent, within } from "storybook/test"
import { myWeek } from "./field-model"
import { FINISHED, STOPS, TODAY } from "./field-fixture"
import { makePeople } from "./field-app-fixture"
import { MyWeekScreen } from "./MyWeekScreen"

// The tech's next seven days, read only (Storybook only): the field view's Schedule tab. No new words; "No visits yet." is the zero phrase Home's empty group uses too.

const meta = {
  title: "Admin/Tech view/My week",
  component: MyWeekScreen,
  args: { days: myWeek(STOPS, TODAY), onTab: fn() },
} satisfies Meta<typeof MyWeekScreen>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

/** Friday has two visits, Monday two, Wednesday a repair; the other days say No visits yet. and keep their place. */
export const NextDays: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Friday, November 13" })).toBeInTheDocument()
    await expect(canvas.getByText("418 Aspen Ct")).toBeInTheDocument()
    await expect(canvas.queryAllByRole("button", { name: /Stop/ })).toHaveLength(0)
    // days with no visits are left out of the list; only a week with none says so
  },
}

/** A week with nothing booked yet. */
export const NothingAhead: Story = { ...phone, args: { days: myWeek(FINISHED, TODAY) } }

function Team({ n }: { n: number }) {
  const [hidden, setHidden] = useState<string[]>([])
  return <MyWeekScreen days={myWeek(STOPS, TODAY)} people={makePeople(n)} hidden={hidden} me="me" onToggle={(id) => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]))} onSet={setHidden} onTab={() => undefined} />
}

/** Ryan's Schedule: ONE People button (the admin's), never a row of pills. 1 person (no control), 3, 8 (search appears) and 25 prove it scales; a tech is given no people at all. */
export const OnePerson: Story = { ...phone, render: () => <Team n={1} />, play: async ({ canvas }) => expect(canvas.queryByRole("button", { name: /People/ })).toBeNull() }
export const ThreePeople: Story = { ...phone, render: () => <Team n={3} />, play: async ({ canvas }) => expect(canvas.getByRole("button", { name: "People: Everyone" })).toBeInTheDocument() }
export const EightPeople: Story = {
  ...phone,
  render: () => <Team n={8} />,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: /People/ }))
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByLabelText("Find a person")).toBeInTheDocument()
    await userEvent.click(body.getByRole("button", { name: "Me" }))
    await userEvent.click(body.getByRole("button", { name: "Done" }))
    await expect(await canvas.findByRole("button", { name: "People: Ryan" })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: /People/ }))
    await userEvent.click(await body.findByRole("button", { name: "Everyone" }))
    await userEvent.click(body.getByRole("button", { name: "Done" }))
    await expect(await canvas.findByRole("button", { name: "People: Everyone" })).toBeInTheDocument()
  },
}
export const TwentyFivePeople: Story = { ...phone, render: () => <Team n={25} /> }
