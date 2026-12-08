import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { minutesAt } from "./field-model"
import { FINISHED, NOTHING_TODAY, NOW, RYAN_FINISHED, RYAN_NOTHING_TODAY, RYAN_STOPS, STOPS, TODAY, TEAM_STOPS, addPhoto, photo } from "./field-fixture"
import { FieldApp } from "./FieldApp"

// Home for both roles (Dec 3 2026, Jobber's Home): the greeting, a map of the signed-in person's own visits, the swipeable cards, the pinned On my way. Ryan adds the whole business's money, People and Needs action lines; a tech has his own counts and his own
// Needs action lines only. States: a normal day, all complete and no visits today (the Active state is the walk in Admin / Tech view / Walkthrough: pressing On my way opens the stop). One reading for each at 375 and in the 1440 frame.
const meta = { title: "Admin/Tech view/Home", component: FieldApp, args: { stops: STOPS, day: TODAY, now: minutesAt(NOW), photos: [photo(1)], addPhoto, start: { at: "tab", tab: "home" } } } satisfies Meta<typeof FieldApp>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

export const RyanNormalDay: Story = { ...phone, args: { role: "admin", stops: RYAN_STOPS }, play: async ({ canvas }) => { await expect(await canvas.findByRole("heading", { level: 1, name: "Good morning, Ryan" })).toBeInTheDocument(); await expect(canvas.getByText("Next visit · Ryan Garner")).toBeInTheDocument() } }
export const RyanAllComplete: Story = { ...phone, args: { role: "admin", stops: RYAN_FINISHED, team: [] }, play: async ({ canvas }) => { await expect((await canvas.findAllByText("5 of 5 complete")).length).toBeGreaterThan(0); await expect(canvas.queryByRole("button", { name: "On my way" })).toBeNull() } }
export const RyanNoVisitsToday: Story = { ...phone, args: { role: "admin", stops: RYAN_NOTHING_TODAY, team: [] }, play: async ({ canvas }) => { await expect(await canvas.findByText("Nothing booked today.")).toBeInTheDocument() } }
export const TechNormalDay: Story = { ...phone, args: { role: "tech" }, play: async ({ canvas }) => { await expect(await canvas.findByRole("heading", { level: 1, name: "Good morning, Aaron" })).toBeInTheDocument(); await expect(canvas.queryByRole("heading", { name: "People" })).toBeNull(); await expect(canvas.queryByText("Unpaid")).toBeNull() } }
export const TechAllComplete: Story = { ...phone, args: { role: "tech", stops: FINISHED }, play: async ({ canvas }) => { await expect(await canvas.findByText("5 of 5 complete")).toBeInTheDocument() } }
export const TechNoVisitsToday: Story = { ...phone, args: { role: "tech", stops: NOTHING_TODAY }, play: async ({ canvas }) => { await expect(await canvas.findByText("Nothing booked today.")).toBeInTheDocument() } }
/** Someone else's visits never reach a tech's Home, even when passed in. */
export const TechNeverSeesOthers: Story = { ...phone, args: { role: "tech", team: RYAN_STOPS }, play: async ({ canvas }) => { await canvas.findByRole("heading", { level: 1 }); await expect(canvas.queryByText("Bryan")).toBeNull(); await expect(canvas.queryByText("792 Cherry Ave")).toBeNull() } }
