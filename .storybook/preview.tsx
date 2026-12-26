import type { Preview } from "@storybook/nextjs-vite"
import { configure } from "storybook/test"
import "./storybook.css"
import { unnamedControls } from "../src/lib/a11y/unnamed-controls"
import { TexterProvider } from "../src/components/blocks/company-context"
import { FieldFrameGate } from "../src/app/(admin)/admin/_screens/field/field-frame"

const preview: Preview = {
  parameters: {
    nextjs: { appDirectory: true },
    backgrounds: {
      default: "cream",
      values: [
        { name: "cream", value: "#FAFAF8" },
        { name: "white", value: "#FFFFFF" },
        { name: "navy", value: "#2B3544" },
      ],
    },
    viewport: {
      options: {
        phone: { name: "Phone 375", styles: { width: "375px", height: "812px" } },
        tablet: { name: "Tablet 768", styles: { width: "768px", height: "1024px" } },
        laptopSmall: { name: "Laptop 1024", styles: { width: "1024px", height: "768px" } },
        laptop: { name: "Laptop 1280", styles: { width: "1280px", height: "800px" } },
        wide: { name: "Wide 1440", styles: { width: "1440px", height: "900px" } },
      },
    },
    layout: "fullscreen",
    // The review guide first (Hannah, Nov 20), then the admin and the customer side, each its clickable walkthrough first, then the reference
    // groups; then the shipped screens, the email renderers and the library.
    options: {
      storySort: {
        order: [
          "Start here",
          "Journeys",
          "Audit",
          "Design system",
          "Customer",
          ["Walkthrough (clickable)", "Booking form", "Booking form, Season Pass", "A customer we know", "Quote"],
          "Admin",
          [
            "Walkthrough (clickable)",
            "Records as pages",
            "Records as pages, tech",
            "Tech view",
            "Jobs grid",
            "Requests",
            "Quotes",
            "Job page, one visit",
            "Job page, Season Pass and return visit",
            "Customer page",
            "Invoices",
            "Confirmations",
            "Navigation",
          ],
          "Messages",
          ["Overview", "Booking and visits", "Billing", "Requests and quotes", "Season Pass", "Marketing", "Account", "To the crew", "Design rules", "Archive of every live email"],
          "Screens",
          [
            "Start here: Scheduler (Nov 26)",
            "Schedule prototype (Nov 25)",
            "Schedule",
            "Home",
            "Jobs",
            "NewJob",
            "Customers",
            "Visits",
            "MoveDialog",
            "Reports",
            "Revenue",
            "Settings",
            "Checkout",
            "Account",
            "Account Home, nothing booked",
            "Account day and time",
            "Account, Season Pass purchase",
            "PassPage",
            "Account not found",
            "Pay",
            "Pay, how an invoice is paid",
            "Pay not found",
          ],
          "Blocks",
          "UI",
        ],
      },
    },
    // Accessibility violations fail story tests (npm run test:stories).
    a11y: { test: "error" },
  },
  tags: ["autodocs"],
  // A story that waits for a dialog or a row (`findBy...`, `waitFor`) gets 10 seconds, as the unit tests do (vitest.setup.ts): the default is 1 second, and a busy CI machine needs longer than that to open a dialog. A real failure still fails, a few seconds later.
  beforeAll: () => {
    configure({ asyncUtilTimeout: 10_000 })
  },
  // Every control of the team phone app has an accessible name (Dec 3 2026: a screen reader and an AI agent drive the app by its accessibility tree). Each "Admin/Tech view" story fails on an unnamed button, link or input.
  afterEach: async ({ title, canvasElement }) => {
    if (!title.startsWith("Admin/Tech view")) return
    const root = canvasElement.ownerDocument.body
    const found = unnamedControls(root).filter((d) => !d.includes("sb-"))
    if (found.length > 0) throw new Error(`Unnamed controls in the field app: ${found.join(", ")}`)
  },
  // The team phone app is a phone: in a wide window it sits in a centred phone frame, labelled (story chrome; see field-frame.tsx). `parameters.fieldFrame: false` opts a story out.
  decorators: [
    (Story, ctx) => (
      // the person signed in to the sample world is Ryan, so a text typed in a story opens with that name (the live admin's layout gives the real one)
      <TexterProvider texter="Ryan">
        <FieldFrameGate title={ctx.title} id={ctx.id} role={ctx.args?.role} mode={ctx.parameters?.fieldFrame}>
          <Story />
        </FieldFrameGate>
      </TexterProvider>
    ),
  ],
}
export default preview
