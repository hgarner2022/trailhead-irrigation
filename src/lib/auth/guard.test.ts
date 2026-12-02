import { beforeEach, describe, expect, it, vi } from "vitest"

const authMock = vi.fn()
vi.mock("@/auth", () => ({ auth: () => authMock() }))
const redirectMock = vi.fn((to: string) => {
  throw new Error(`redirect:${to}`)
})
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirectMock(to) }))

const accountPrincipalMock = vi.fn(async (_db: unknown, p: unknown) => p)
vi.mock("./account-principal", () => ({ accountPrincipal: (db: unknown, p: unknown) => accountPrincipalMock(db, p) }))
vi.mock("@/db", () => ({ db: () => ({}) }))
// who the person is today: the same principal unless a test says they were demoted (a role) or taken out of service (null)
const currentMock = vi.fn(async (_db: unknown, p: unknown): Promise<unknown> => p)
vi.mock("./current", () => ({ currentPrincipal: (db: unknown, p: unknown) => currentMock(db, p) }))

import { requireAdmin, requireCustomer, roleAtLeast } from "./guard"

const person = (type: "admin" | "customer", role?: "owner" | "admin" | "tech") => ({
  principal: { kind: "person", id: "u", email: "x@y.com", organizationId: "o", type, role, customerId: type === "customer" ? "c" : undefined },
})

beforeEach(() => {
  authMock.mockReset()
  redirectMock.mockClear()
})

describe("requireAdmin", () => {
  it("returns an admin", async () => {
    authMock.mockResolvedValue(person("admin", "admin"))
    expect((await requireAdmin()).email).toBe("x@y.com")
  })
  it("redirects a stranger and a customer to the admin sign-in", async () => {
    authMock.mockResolvedValue(null)
    await expect(requireAdmin()).rejects.toThrow("redirect:/admin/sign-in")
    authMock.mockResolvedValue(person("customer"))
    await expect(requireAdmin()).rejects.toThrow("redirect:/admin/sign-in")
  })
  it("redirects an admin below the minimum role", async () => {
    authMock.mockResolvedValue(person("admin", "tech"))
    await expect(requireAdmin("owner")).rejects.toThrow("redirect:/admin/sign-in")
    authMock.mockResolvedValue(person("admin", "owner"))
    expect((await requireAdmin("owner")).role).toBe("owner")
  })
})

describe("requireAdmin reads the person as they are today", () => {
  it("sends a person taken out of service to sign in, whatever their session says", async () => {
    authMock.mockResolvedValue(person("admin", "admin"))
    currentMock.mockResolvedValueOnce(null)
    await expect(requireAdmin()).rejects.toThrow("redirect:/admin/sign-in")
  })
  it("takes the role from today: an admin made a tech no longer passes an admin-only page", async () => {
    authMock.mockResolvedValue(person("admin", "admin"))
    currentMock.mockResolvedValueOnce({ ...person("admin", "tech").principal })
    await expect(requireAdmin("admin")).rejects.toThrow("redirect:/admin/sign-in")
    currentMock.mockResolvedValueOnce({ ...person("admin", "tech").principal })
    expect((await requireAdmin()).role).toBe("tech")
  })
  it("sends a former staff member with no customer record away from the account too", async () => {
    authMock.mockResolvedValue(person("admin", "admin"))
    currentMock.mockResolvedValueOnce(null)
    await expect(requireCustomer()).rejects.toThrow("redirect:/account/sign-in")
  })
})

describe("requireCustomer", () => {
  it("returns a customer or an admin", async () => {
    authMock.mockResolvedValue(person("customer"))
    expect((await requireCustomer()).type).toBe("customer")
    authMock.mockResolvedValue(person("admin", "owner"))
    expect((await requireCustomer()).type).toBe("admin")
  })
  it("hands an admin to accountPrincipal, which may resolve them to the customer record with their email", async () => {
    accountPrincipalMock.mockResolvedValueOnce({ ...person("customer").principal, customerId: "c-owner" })
    authMock.mockResolvedValue(person("admin", "owner"))
    expect(await requireCustomer()).toMatchObject({ type: "customer", customerId: "c-owner" })
  })
  it("redirects a stranger to the account sign-in", async () => {
    authMock.mockResolvedValue({})
    await expect(requireCustomer()).rejects.toThrow("redirect:/account/sign-in")
  })
})

it("orders the roles", () => {
  expect(roleAtLeast("owner", "admin")).toBe(true)
  expect(roleAtLeast("tech", "admin")).toBe(false)
  expect(roleAtLeast(undefined, "tech")).toBe(false)
})
