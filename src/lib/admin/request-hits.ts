import type { SearchHit } from "./search-hit"

/** What the request search needs of a request (the `requests.list` row). */
export interface RequestSearchRow {
  id: string
  firstName: string
  lastName: string | null
  phone: string | null
  email: string | null
  street: string | null
  town: string | null
  serviceName: string | null
  state: "new" | "seen" | "archived"
  becameQuoteId: string | null
  becameJobId: string | null
}

const digits = (s: string) => s.replace(/\D/g, "")

/** The requests group of Cmd+K: a request still waiting (New or Seen, not yet a quote or a job) found by name, street, email, phone or service. It opens the request's own page. */
export function requestHits(rows: readonly RequestSearchRow[], query: string, limit = 3): SearchHit[] {
  const q = query.trim().toLowerCase()
  const d = digits(q)
  return rows
    .filter((r) => r.state !== "archived" && !r.becameQuoteId && !r.becameJobId)
    .filter((r) => `${r.firstName} ${r.lastName ?? ""} ${r.street ?? ""} ${r.email ?? ""} ${r.serviceName ?? ""}`.toLowerCase().includes(q) || (d.length >= 3 && digits(r.phone ?? "").includes(d)))
    .slice(0, limit)
    .map((r) => ({
      kind: "request" as const,
      id: r.id,
      title: [r.firstName, r.lastName].filter(Boolean).join(" "),
      detail: [r.serviceName, r.town].filter(Boolean).join(" · "),
      href: `/admin/requests/${encodeURIComponent(r.id)}`,
      ...(r.phone ? { contact: r.phone } : {}),
    }))
}
