import "server-only"
import { headers } from "next/headers"
import { AdminShell } from "@/components/blocks/AdminShell"
import { CompanyProvider } from "@/components/blocks/company-context"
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
  const name = principal.email.split("@")[0] ?? principal.email
  const initials = name.slice(0, 2).toUpperCase()

  async function onSignOut() {
    "use server"
    await signOut({ redirectTo: "/admin/sign-in" })
  }

  // A tech has no Reports, Settings or Requests, but has Quotes (the ones they made) and Invoices, so a tech's More holds them: Requests, Quotes and Invoices are in the rail and in More, each with its count.
  const tech = principal.role === "tech"
  // Everything the frame reads, in one go (`shell-data.ts`): the rail's counts, the Messages badge, the past-due count, the company and what a text typed here opens with.
  const { counts, unread, pastDue, company, texter } = await loadShellData(await ctxFromSession())
  return (
    <CompanyProvider company={company} texter={texter}>
      <AdminShell current={sectionOf(pathname)} user={{ initials, name }} tech={tech} requests={tech ? undefined : { count: counts.requests }} quotes={{ count: counts.quotes }} invoices={{ count: pastDue }} onSignOut={onSignOut} onSearch={searchAdmin} banner={contactNobody() ? PRACTICE_MODE_BANNER : undefined} messages={{ actions: messageActions, unread, readOnly: principal.role === "tech" }}>
        {children}
      </AdminShell>
    </CompanyProvider>
  )
}
