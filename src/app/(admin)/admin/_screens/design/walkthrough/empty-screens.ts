// The empty and error screens of the admin walk (Dec 1 2026): one list, read by the guide's "Empty and error screens" group and by the screen's own chips,
// so a screen is one click from the steps and the chips stay for switching without going back to the list.

export const EMPTY = [
  { value: "home", label: "Home, nothing booked" },
  { value: "homeGroups", label: "Home, a group with no visits" },
  { value: "schedule", label: "Schedule, empty week" },
  { value: "scheduleTray", label: "Schedule, nothing unscheduled" },
  { value: "requests", label: "Requests, none yet" },
  { value: "quotes", label: "Quotes, none yet" },
  { value: "invoices", label: "Invoices, none yet" },
  { value: "jobs", label: "Jobs, none yet" },
  { value: "bareJob", label: "A job with no visits, lines or payments" },
  { value: "customers", label: "Customers, none yet" },
  { value: "customer", label: "A customer with nothing yet" },
  { value: "reports", label: "Reports, no data" },
  { value: "settings", label: "Settings, a new account" },
  { value: "failed", label: "A page that could not load" },
  { value: "notFound", label: "An address that is not a page" },
  { value: "noJob", label: "A job that is not there" },
  { value: "loading", label: "A page loading" },
] as const
export type EmptyKey = (typeof EMPTY)[number]["value"]
export const EMPTY_GROUP = "Empty and error screens"
