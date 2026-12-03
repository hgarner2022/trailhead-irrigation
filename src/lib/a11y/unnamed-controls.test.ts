import { describe, expect, it } from "vitest"
import { unnamedControls } from "./unnamed-controls"

const html = (s: string) => {
  const d = document.createElement("div")
  d.innerHTML = s
  document.body.append(d)
  return d
}

describe("unnamedControls", () => {
  it("finds a button with no name and passes a named one", () => {
    const d = html('<button class="a"><svg></svg></button><button aria-label="Create"></button><button>Done</button><a href="/x">Open</a><a href="/y"></a><input aria-label="Search" />')
    const found = unnamedControls(d)
    expect(found).toHaveLength(2)
    expect(found[0]).toMatch(/^button/)
    expect(found[1]).toMatch(/^a/)
  })
  it("skips hidden controls and reads a label and aria-labelledby", () => {
    const d = html('<button aria-hidden="true"></button><div hidden><button></button></div><label for="q">Name</label><input id="q" /><span id="t">Chris</span><button aria-labelledby="t"></button><div role="button"></div>')
    expect(unnamedControls(d)).toEqual(["div[role=button]"])
  })
})
