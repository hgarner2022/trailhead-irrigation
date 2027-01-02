import { act, render, screen } from "@testing-library/react"
import { useRef } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { DRAWN_BY_MS, useFrameDrawn } from "@/app/(booking)/booking/_screens/StripeCard"

// Stripe's frame arrives tall and blank and takes its real height once its form is drawn: that change is the sign the loading shapes wait for.

type Seen = (entries: { contentRect: { height: number } }[]) => void
let seen: Seen | null = null

function Box() {
  const box = useRef<HTMLDivElement>(null)
  const drawn = useFrameDrawn(box)
  return (
    <div ref={box}>
      <iframe title="card" />
      <p>{drawn ? "drawn" : "loading"}</p>
    </div>
  )
}

const size = (height: number) => act(() => seen?.([{ contentRect: { height } }]))

describe("useFrameDrawn", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    seen = null
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: Seen) {
          seen = cb
        }
        observe() {}
        disconnect() {}
      },
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it("is loading while the frame keeps the height it arrived with, and drawn once it changes", () => {
    render(<Box />)
    expect(screen.getByText("loading")).toBeInTheDocument()
    size(620)
    size(620)
    expect(screen.getByText("loading")).toBeInTheDocument()
    size(862)
    expect(screen.getByText("drawn")).toBeInTheDocument()
  })

  it("never stays loading past the limit, for a frame whose height never changes", () => {
    render(<Box />)
    size(620)
    act(() => void vi.advanceTimersByTime(DRAWN_BY_MS))
    expect(screen.getByText("drawn")).toBeInTheDocument()
  })

  it("is drawn at once where the browser cannot watch sizes", () => {
    vi.unstubAllGlobals()
    vi.stubGlobal("ResizeObserver", undefined)
    render(<Box />)
    expect(screen.getByText("drawn")).toBeInTheDocument()
  })
})
