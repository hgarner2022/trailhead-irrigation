import { readFileSync } from "node:fs"
import { DEFAULT_COMPANY_DETAILS } from "@/lib/settings/company"
import { join } from "node:path"
import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Footer } from "./Footer"

// UX audit row 16: the footer is the crawlable copy so it stays, but its links are tappable: 44px below md, compact from md. Markup unchanged.
describe("Footer tap targets", () => {
  it("every link in the three link columns is 44px below md and back to compact from md", () => {
    render(<Footer company={DEFAULT_COMPANY_DETAILS} />)
    for (const heading of ["Services", "Service areas", "Company"]) {
      const links = screen.getByRole("navigation", { name: heading }).querySelectorAll("a")
      expect(links.length).toBeGreaterThan(0)
      for (const l of links) {
        expect(l.className).toContain("min-h-(--control-touch)")
        expect(l.className).toContain("md:min-h-0")
      }
    }
  })
  it("the phone, the email and the legal links are 44px below md too", () => {
    render(<Footer company={DEFAULT_COMPANY_DETAILS} />)
    for (const name of [/\(970\) 692-7270/, /ryan@trailheadirrigation\.com/, "Privacy Policy", "Terms & Conditions"]) {
      const link = screen.getByRole("link", { name })
      expect(link.className).toContain("min-h-(--control-touch)")
      expect(link.className).toContain("md:min-h-0")
    }
  })
  it("the account link (Sign in for a guest) is in the Company column at 44px, and the header no longer has it", () => {
    render(<Footer company={DEFAULT_COMPANY_DETAILS} />)
    const link = within(screen.getByRole("navigation", { name: "Company" })).getByRole("link", { name: "Sign in" })
    expect(link).toHaveAttribute("href", "/account/sign-in")
    expect(link.className).toContain("min-h-(--control-touch)")
    expect(link.className).toContain("md:min-h-0")
    expect(readFileSync(join(__dirname, "Header.tsx"), "utf8")).not.toContain("AccountLink")
  })
})
