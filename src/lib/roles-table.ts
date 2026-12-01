// What each role may do (Hannah, Dec 1 2026), written once for the Design system's Roles section; `docs/ROLES.md` carries the same table. Pure data.

export interface RoleRow { what: string; admin: string; tech: string }

export const ROLE_TABLE: readonly RoleRow[] = [
  { what: "Schedule and My week", admin: "Every person's schedule", tech: "Their own visits, day and week only" },
  { what: "Book jobs, send quotes, add customers", admin: "Yes", tech: "Yes" },
  { what: "Collect payment, send invoices", admin: "Yes", tech: "Yes" },
  { what: "Notes, photos, checklists", admin: "Yes", tech: "Yes" },
  { what: "Gate code and access notes", admin: "Every property", tech: "Their own visits" },
  { what: "Refund a payment, cancel a job, change a price", admin: "Yes", tech: "No for now (your call)" },
  { what: "Reports", admin: "Yes", tech: "No for now (your call)" },
  { what: "Settings, People, API keys", admin: "Yes", tech: "No" },
] as const
