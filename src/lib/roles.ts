// The two roles (Hannah, Dec 1 2026): admin and tech. Pure and shared by the screens, the API and auth; `docs/ROLES.md` is the table.
// The database enum still holds a legacy "owner" until the real build migrates it; every reader goes through `normalizeRole`.

export type Role = "admin" | "tech"

/** Any role value as stored or sent, including the legacy "owner" and "manager": owner and manager read as admin, anything else unknown as tech. */
export function normalizeRole(raw: string | null | undefined): Role {
  return raw === "admin" || raw === "owner" || raw === "manager" ? "admin" : "tech"
}

export const isAdminRole = (raw: string | null | undefined): boolean => normalizeRole(raw) === "admin"

/**
 * Whose schedules `viewer` may open. A tech: only their own. An admin: everyone. Everything that narrows a schedule (the tech's visible
 * visits, the Schedule and My week person pickers, the walkthrough personas) asks this and never checks a role itself, so a later
 * tech lead (their own plus their team's) is a change here and nowhere else.
 */
export function schedulePeopleFor<P extends { id: string; role: string }>(viewer: { id: string; role: string }, allPeople: readonly P[]): P[] {
  if (isAdminRole(viewer.role)) return [...allPeople]
  return allPeople.filter((p) => p.id === viewer.id)
}
