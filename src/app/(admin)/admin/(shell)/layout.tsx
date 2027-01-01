import "server-only"
import { headers } from "next/headers"
import { AdminShell } from "@/components/blocks/AdminShell"
import { CompanyProvider } from "@/components/blocks/company-context"
import { ServiceAreaProvider } from "@/components/blocks/service-area-context"
import { signOut } from "@/auth"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { contactNobody, PRACTICE_MODE_BANNER } from "@/lib/contact-nobody"
import { messageActions } from "./message-action-set"
import { searchAdmin } from "./search-action"
import { sectionOf } from "./section"
import { loadShellData } from "./shell-data"

/** The frame around every admin page. `/admin/sign-in` is outside this group, so it has no rail. */
export default async function ShellLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const principal = await requireAdmin()
  const pathname = (await headers()).get("x-pathname")
  async function onSignOut() {
    "use server"
    await signOut({ redirectTo: "/admin/sign-in" })
  }

  // A tech has no Reports, Settings or Requests, but has Quotes (the ones they made) and Invoices, so a tech's More holds them: Requests, Quotes and Invoices are in the rail and in More, each with its count.
  const tech = principal.role === "tech"
  // Everything the frame reads, in one go (`shell-data.ts`): the rail's counts, the Messages badge, the past-due count, the company and what a text typed here opens with.
  const { counts, unread, pastDue, company, area, texter, me } = await loadShellData(await ctxFromSession())
  // The account menu reads the person's own name; an email with no person row keeps the address's first part and has no Profile.
  const name = me?.name ?? principal.email.split("@")[0] ?? principal.email
  const initials = me?.initials ?? name.slice(0, 2).toUpperCase()
  return (
    <CompanyProvider company={company} texter={texter}>
      <AdminShell current={sectionOf(pathname)} user={{ initials, name, photo: me?.photo ?? null }} profileHref={me ? "/admin/profile" : undefined} tech={tech} requests={tech ? undefined : { count: counts.requests }} quotes={{ count: counts.quotes }} invoices={{ count: pastDue }} onSignOut={onSignOut} onSearch={searchAdmin} banner={contactNobody() ? PRACTICE_MODE_BANNER : undefined} messages={{ actions: messageActions, unread, readOnly: principal.role === "tech" }}>
        <ServiceAreaProvider area={area}>{children}</ServiceAreaProvider>
      </AdminShell>
    </CompanyProvider>
  )
}
