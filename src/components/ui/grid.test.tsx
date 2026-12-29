import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { COLUMNS, Grid } from "./grid"

const classOf = (node: React.ReactElement) => render(node).container.firstElementChild!.className.split(" ")

describe("Grid columns", () => {
  it("a named shape replaces cols and adds no gap or alignment of its own", () => {
    expect(classOf(<Grid columns="one-two" />)).toEqual(["grid", COLUMNS["one-two"]])
  })
  it("takes a gap when one is given", () => {
    expect(classOf(<Grid columns="label-column" gapX="lg" gapY="snug" />)).toEqual(["grid", COLUMNS["label-column"], "gap-x-6", "gap-y-3"])
  })
  it("without a shape keeps one column, a 24px gap and short columns", () => {
    expect(classOf(<Grid />)).toEqual(["grid", "grid-cols-1", "gap-6", "items-start"])
  })
})
