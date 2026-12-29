import "server-only"
import { headers } from "next/headers"
import { callApi } from "@/api/core/call"
import { peopleMe } from "@/api/v1/people/handlers"
import { AdminShell } from "@/components/blocks/AdminShell"
import { CompanyProvider } from "@/components/blocks/company-context"
import { signOut } from "@/auth"
import { loadTexter } from "@/lib/messaging/texter"
import { loadCompany } from "@/lib/settings/server/company"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { railCounts } from "@/lib/admin/requests-quotes-data"
import { requireAdmin } from "@/lib/auth/guard"
import { contactNobody, PRACTICE_MODE_BANNER } from "@/lib/contact-nobody"
import { pastDueInvoices } from "./invoice-actions"
import { messageActions } from "./message-action-set"
import { unreadMessages } from "./messages-actions"
import { searchAdmin } from "./search-action"
import { sectionOf } from "./section"

/** The frame around every admin page. `/admin/sign-in` is outside this group, so it has no rail. */
export default async function ShellLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const principal = await requireAdmin()
  const pathname = (await headers()).get("x-pathname")
  // The account menu reads the person's own name; an email with no person row keeps the address's first part and has no Profile.
  const me = await ctxFromSession().then((ctx) => callApi(ctx, peopleMe, {})).catch(() => null)
  const name = me?.name ?? principal.email.split("@")[0] ?? principal.email
  const initials = me?.initials ?? name.slice(0, 2).toUpperCase()

  async function onSignOut() {
    "use server"
    await signOut({ redirectTo: "/admin/sign-in" })
  }

  // A tech has no Reports, Settings or Requests, but has Quotes (the ones they made) and Invoices, so a tech's More holds them: Requests, Quotes and Invoices are in the rail and in More, each with its count.
  const tech = principal.role === "tech"
  const counts = await ctxFromSession().then((ctx) => railCounts(ctx, { tech, email: principal.email })).catch(() => ({ requests: 0, quotes: 0 }))
  // The Messages icon's badge: conversations with an unread reply. A failed read shows no badge rather than stopping the page.
  const unread = await unreadMessages()
  // Invoices are in the rail with the count of invoices past due; a failed read shows no count.
  const pastDue = await pastDueInvoices()
  // What a text typed here opens with ("Hey, this is Ryan with Trailhead Lawn & Irrigation."), for the boxes that show and count a text before it goes.
  const company = await loadCompany(undefined, principal.organizationId)
  const texter = await loadTexter(principal.organizationId, principal.email)
  return (
    <CompanyProvider company={company} texter={texter}>
      <AdminShell current={sectionOf(pathname)} user={{ initials, name }} profileHref={me ? "/admin/profile" : undefined} tech={tech} requests={tech ? undefined : { count: counts.requests }} quotes={{ count: counts.quotes }} invoices={{ count: pastDue.ok ? pastDue.data : 0 }} onSignOut={onSignOut} onSearch={searchAdmin} banner={contactNobody() ? PRACTICE_MODE_BANNER : undefined} messages={{ actions: messageActions, unread: unread.ok ? unread.data : 0, readOnly: principal.role === "tech" }}>
        {children}
      </AdminShell>
    </CompanyProvider>
  )
}
