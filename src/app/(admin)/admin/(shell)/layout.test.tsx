// @vitest-environment node
import { describe, expect, it, vi } from "vitest"
import type { ReactElement } from "react"

// The shell around every admin page tells the rail who is signed in: a tech's rail leaves out Reports and Settings (docs/ROLES.md).
const state = vi.hoisted(() => ({ role: "admin" as "admin" | "tech" }))
vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-pathname": "/admin" }) }))
vi.mock("@/auth", () => ({ signOut: vi.fn() }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => ({ email: "pat@example.com", role: state.role }) }))
vi.mock("./messages-actions", () => ({ unreadMessages: async () => ({ ok: true, data: 0 }) }))
vi.mock("./message-action-set", () => ({ messageActions: {} }))
vi.mock("./search-action", () => ({ searchAdmin: vi.fn() }))
vi.mock("@/lib/admin/api-ctx", () => ({ ctxFromSession: async () => ({}) }))
vi.mock("@/lib/admin/requests-quotes-data", () => ({ railCounts: async (_ctx: unknown, o: { tech: boolean }) => ({ requests: o.tech ? 0 : 2, quotes: 3 }) }))

vi.mock("@/lib/settings/server/company", () => ({ loadCompany: async () => companyOf({ textsName: "Front Range Sprinklers" }) }))

import { companyOf, type Company } from "@/lib/settings/company"
import ShellLayout from "./layout"

/** The shell itself: the layout hands it over inside the company the text boxes read. */
async function shell<P>() {
  const outer = (await ShellLayout({ children: null })) as ReactElement<{ company: Company; children: ReactElement<P> }>
  expect(outer.props.company.textsName).toBe("Front Range Sprinklers")
  return outer.props.children
}

describe("the admin shell layout", () => {
  it("passes tech to the shell for a tech and not for an admin", async () => {
    state.role = "tech"
    const asTech = await shell<{ tech?: boolean; noMore?: boolean }>()
    expect(asTech.props.tech).toBe(true)
    // a tech has Quotes (their own), so their More is not empty
    expect(asTech.props.noMore).toBeFalsy()
    state.role = "admin"
    const asAdmin = await shell<{ tech?: boolean; noMore?: boolean }>()
    expect(asAdmin.props.tech).toBe(false)
    expect(asAdmin.props.noMore).toBeFalsy()
  })

  it("draws Requests and Quotes with their counts for an admin, and only Quotes for a tech", async () => {
    type Props = { requests?: { count: number }; quotes?: { count: number } }
    state.role = "admin"
    const asAdmin = await shell<Props>()
    expect(asAdmin.props.requests).toEqual({ count: 2 })
    expect(asAdmin.props.quotes).toEqual({ count: 3 })
    state.role = "tech"
    const asTech = await shell<Props>()
    expect(asTech.props.requests).toBeUndefined()
    expect(asTech.props.quotes).toEqual({ count: 3 })
  })
})
