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

import ShellLayout from "./layout"

describe("the admin shell layout", () => {
  it("passes tech to the shell for a tech and not for an admin", async () => {
    state.role = "tech"
    const asTech = (await ShellLayout({ children: null })) as ReactElement<{ tech?: boolean; noMore?: boolean }>
    expect(asTech.props.tech).toBe(true)
    expect(asTech.props.noMore).toBe(true)
    state.role = "admin"
    const asAdmin = (await ShellLayout({ children: null })) as ReactElement<{ tech?: boolean; noMore?: boolean }>
    expect(asAdmin.props.tech).toBe(false)
    expect(asAdmin.props.noMore).toBe(false)
  })
})
