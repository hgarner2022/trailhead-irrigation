import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Unstyled } from "@storybook/addon-docs/blocks"
import { expect, userEvent, within } from "storybook/test"
import { FieldSystem } from "./FieldSystem"

// The Field app half of the Design system: tokens, every component with its states, the screen map and the build-readiness list. A Docs page; the one story is hidden from the sidebar and runs the page's quality gates:
// every control is at least 48 points (measured), every component spec names its React Native equivalent, a choice row can be pressed and a checklist box ticked.
const Docs = () => (
  <Unstyled>
    <FieldSystem />
  </Unstyled>
)

const meta = {
  title: "Design system/Field app",
  component: FieldSystem,
  parameters: { layout: "fullscreen", docs: { page: Docs, description: { component: "The field tier: tokens, components with states, screen map, icon sketch and build readiness." } } },
} satisfies Meta<typeof FieldSystem>
export default meta
type Story = StoryObj<typeof meta>

export const Page: Story = {
  tags: ["!dev"],
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getByRole("heading", { level: 2, name: "Screen map" })).toBeInTheDocument()
    // every spec names its React Native equivalent
    for (const spec of canvasElement.querySelectorAll('[data-slot="field-spec"]')) await expect(within(spec as HTMLElement).getByText("RN")).toBeInTheDocument()
    // every control on a stage is at least 48 points in both directions (the field's minimum)
    const small: string[] = []
    for (const stage of canvasElement.querySelectorAll("[data-ds-targets]"))
      for (const el of stage.querySelectorAll<HTMLElement>('button, a[href], [role="radio"], [role="checkbox"], input:not([type="file"])')) {
        if (el.closest('[aria-hidden="true"]') || el.classList.contains("sr-only")) continue
        const r = el.getBoundingClientRect()
        if (r.height < 47.5 || r.width < 47.5) small.push(`${el.getAttribute("aria-label") ?? el.textContent?.trim()} ${Math.round(r.width)}x${Math.round(r.height)}`)
      }
    await expect(small).toEqual([])
    // interaction: a choice row can be chosen, a checklist box ticked
    await userEvent.click(c.getByRole("radio", { name: "Cash" }))
    await expect(c.getByRole("radio", { name: "Cash" })).toHaveAttribute("aria-checked", "true")
    const box = c.getAllByRole("checkbox", { name: "Walk the zones" })[0]!
    await userEvent.click(box)
    await expect(box).toHaveAttribute("aria-checked", "true")
  },
}
