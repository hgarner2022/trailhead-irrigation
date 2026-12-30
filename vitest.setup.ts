import "@testing-library/jest-dom/vitest"
import { afterEach, vi } from "vitest"
import { cleanup, configure } from "@testing-library/react"
import { createElement, type ReactNode } from "react"

afterEach(cleanup)

// Outside a build, Next's config hands the test run `__NEXT_CACHE_COMPONENTS="false"`, a string that reads as on: `next/og` (the pass card picture) then asks for a server module a test does not have. A real build compiles the value in.
if (process.env.__NEXT_CACHE_COMPONENTS === "false") delete process.env.__NEXT_CACHE_COMPONENTS

// findBy* and waitFor give up after 1 s by default, which a busy machine (a CI runner, two test runs at once) overruns while the screen is still rendering. A passing test never waits this long.
configure({ asyncUtilTimeout: 10_000 })

// The sheets refresh the page when they are closed (`useRouter().refresh()`); jsdom has no mounted app router, so unit tests get one that does nothing. The real router runs in Storybook and the app.
vi.mock("next/navigation", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/navigation")>()), useRouter: () => ({ refresh: () => {}, push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} }) }))

// jsdom has no layout, so react-resizable-panels would treat every pointer-down as a hit on its handle and swallow
// clicks and typing inside the side panel. Unit tests get plain elements with the same roles and props; the real
// drag, the arrow keys and the limits are exercised in Chromium by the SidePanel stories (npm run test:stories).
vi.mock("react-resizable-panels", () => {
  const strip = ({ children, ...rest }: Record<string, unknown> & { children?: ReactNode }) => {
    const props: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(rest)) if (!["orientation", "defaultSize", "minSize", "maxSize", "panelRef", "groupResizeBehavior", "collapsible", "onLayoutChanged"].includes(key)) props[key] = value
    return { props, children }
  }
  const Group = (p: Record<string, unknown>) => {
    const { props, children } = strip(p)
    return createElement("div", { ...props, "data-group": "true" }, children)
  }
  const Panel = (p: Record<string, unknown>) => {
    const { props, children } = strip(p)
    return createElement("div", { ...props, "data-panel": "true" }, children)
  }
  const Separator = (p: Record<string, unknown>) => {
    const { props, children } = strip(p)
    return createElement("div", { ...props, role: "separator", tabIndex: 0, "aria-orientation": "vertical" }, children)
  }
  return { Group, Panel, Separator }
})

// jsdom has no ResizeObserver, which Radix's popper (Tooltip, Popover) needs to place its content; the real one runs in Chromium.
// Set directly, never with `vi.stubGlobal`: a test's own `vi.unstubAllGlobals()` would take a stubbed default away while a screen is still unmounting.
if (typeof globalThis.ResizeObserver === "undefined") globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver

// jsdom has no matchMedia either. A screen that reads it (the Schedule, the checkout) may still call it while it unmounts, after a test has removed its own stub, which made
// ScheduleTimeOff.test.tsx fail four runs in five ("window.matchMedia is not a function"). This default always answers "does not match"; a test that needs a match stubs its own.
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({ matches: false, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }),
  })
}
