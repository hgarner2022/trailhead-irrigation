import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { AccountLoading, CheckoutLoading, PayLoading } from "./CustomerLoading"

describe("CustomerLoading", () => {
  it.each(["home", "visits", "pass", "details"] as const)("the %s skeleton is a busy main with shapes and no words", (page) => {
    const { container } = render(<AccountLoading page={page} />)
    const main = container.querySelector("main")!
    expect(main).toHaveAttribute("aria-busy", "true")
    expect(main.getAttribute("data-page")).toBe(page)
    expect(container.querySelectorAll("[data-slot=skeleton]").length).toBeGreaterThan(3)
    expect(container.textContent).toBe("")
  })

  it("the pay and checkout skeletons have no words either", () => {
    for (const ui of [<PayLoading key="p" />, <CheckoutLoading key="c" />]) {
      const { container, unmount } = render(ui)
      expect(container.textContent).toBe("")
      unmount()
    }
  })

  it("the skeleton's pulse is off under reduced motion", () => {
    expect(readFileSync(join(__dirname, "../ui/skeleton.tsx"), "utf8")).toContain("motion-reduce:animate-none")
  })
})
