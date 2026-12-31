import { render, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DayMap } from "./DayMap"
import { placesOf } from "./day-map-places"
import { PEOPLE } from "./scheduler-panels-fixtures"

// The map itself needs WebGL, so MapLibre is stood in for: markers land in the container and fitBounds is counted.
const fits = vi.fn()
vi.mock("./day-map-style", async () => {
  const { Map, Marker } = await import("maplibre-gl")
  return { loadMapLibrary: async () => ({ Map, Marker, style: "" }), collapseCredit: () => {}, webglSupported: () => true }
})
vi.mock("maplibre-gl", () => {
  class Map {
    el: HTMLElement
    constructor(o: { container: HTMLElement }) {
      this.el = o.container
    }
    getCanvas = () => document.createElement("canvas")
    on = () => {}
    remove = () => {}
    easeTo = () => {}
    getContainer = () => this.el
    fitBounds = fits
    project = (p: { lng: number; lat: number }) => ({ x: p.lng, y: p.lat })
  }
  class Marker {
    at = { lng: 0, lat: 0 }
    constructor(private o: { element: HTMLElement }) {}
    setLngLat = ([lng, lat]: [number, number]) => ((this.at = { lng, lat }), this)
    getLngLat = () => this.at
    setOffset = () => this
    addTo = (m: Map) => (m.el.append(this.o.element), this)
    remove = () => this.o.element.remove()
  }
  return { Map, Marker }
})

const WAITING = [
  { id: "a", lat: 40.05, lng: -105.05, name: "Andrea Dalton" },
  { id: "b", lat: 40.05, lng: -105.05, name: "Andrea Dalton" },
  { id: "c", lat: 40.06, lng: -105.04, name: "Nick Larson" },
]
const circles = () => [...document.querySelectorAll<HTMLElement>("[data-unscheduled]")]

beforeEach(() => fits.mockClear())

describe("DayMap, waiting visits", () => {
  it("groups the jobs at one address", () => {
    expect(placesOf(WAITING).map((p) => [p.ids, p.names])).toEqual([[["a", "b"], ["Andrea Dalton"]], [["c"], ["Nick Larson"]]])
  })
  it("draws one named circle per address, and a press reports its jobs", async () => {
    const press = vi.fn()
    render(<DayMap stops={[]} people={PEOPLE} hollow={WAITING} onSelect={() => {}} onPlacePress={press} />)
    await waitFor(() => expect(circles()).toHaveLength(2))
    expect(circles()[0]).toHaveAccessibleName("Andrea Dalton, 2 unscheduled")
    expect(circles()[0]).toHaveTextContent("2Andrea Dalton")
    circles()[0].click()
    expect(press).toHaveBeenCalledWith(["a", "b"])
  })
  it("leaves the view alone when the same points are drawn again", async () => {
    const { rerender } = render(<DayMap stops={[]} people={PEOPLE} hollow={WAITING} onSelect={() => {}} />)
    await waitFor(() => expect(fits).toHaveBeenCalledTimes(1))
    rerender(<DayMap stops={[]} people={PEOPLE} hollow={[...WAITING]} hoverId="c" onSelect={() => {}} />)
    expect(fits).toHaveBeenCalledTimes(1)
    rerender(<DayMap stops={[]} people={PEOPLE} hollow={WAITING.slice(2)} onSelect={() => {}} />)
    expect(fits).toHaveBeenCalledTimes(2)
  })
})
