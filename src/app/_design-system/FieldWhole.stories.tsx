import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Unstyled } from "@storybook/addon-docs/blocks"
import { expect, within } from "storybook/test"
import { FieldWhole } from "./FieldWhole"
import { RYAN_SCREENS, STATE_SCREENS, TECH_SCREENS } from "./field-whole-map"

// The whole team phone app on one page (docs/plans/2026-12-02-field-app-holistic-design.md): the jobs, the two bars, the screen map and every screen in journey order as a live thumbnail of its story.
// A Docs page; the one story is hidden from the sidebar and checks the page against the design: the same four tabs for both, a map per role, and a frame for every screen.
const Docs = () => (
  <Unstyled>
    <FieldWhole />
  </Unstyled>
)

const meta = {
  title: "Design system/Team phone app: the whole app",
  component: FieldWhole,
  parameters: { layout: "fullscreen", docs: { page: Docs, description: { component: "The whole app at a glance: the two people, the two tab bars, the screen map and every screen in the order of a day." } } },
} satisfies Meta<typeof FieldWhole>
export default meta
type Story = StoryObj<typeof meta>

export const Page: Story = {
  tags: ["!dev"],
  // the test draws the frames without loading forty stories inside one
  args: { live: false },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const tabsOf = (name: string) => within(c.getByRole("list", { name })).getAllByRole("listitem").map((li) => li.textContent)
    await expect(tabsOf("Ryan: the tabs")).toEqual(["Home", "Schedule", "Search", "Messages"])
    await expect(tabsOf("A tech: the tabs")).toEqual(["Home", "Schedule", "Search", "Messages"])
    await expect(c.getByRole("group", { name: "Ryan: screen map" })).toBeInTheDocument()
    await expect(c.getByRole("group", { name: "A tech: screen map" })).toBeInTheDocument()
    await expect(canvasElement.querySelectorAll('[data-slot="whole-thumb"]').length).toBe(RYAN_SCREENS.length + TECH_SCREENS.length + STATE_SCREENS.length)
    // every built screen links to its story; a screen that is not built is not a link
    await expect(c.getAllByRole("link", { name: /^Open the story: / }).length).toBe([...RYAN_SCREENS, ...TECH_SCREENS, ...STATE_SCREENS].filter((x) => x.id).length)
  },
}
