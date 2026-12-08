import "server-only"
import { headers } from "next/headers"
import { AdminShell } from "@/components/blocks/AdminShell"
import { signOut } from "@/auth"
import { requireAdmin } from "@/lib/auth/guard"
import { contactNobody, PRACTICE_MODE_BANNER } from "@/lib/contact-nobody"
import { messageActions } from "./message-action-set"
import { unreadMessages } from "./messages-actions"
import { searchAdmin } from "./search-action"
import { sectionOf } from "./section"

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

  // A tech has no Reports or Settings, and the live shell has no Requests, Quotes or Invoices, so More would open an empty sheet: a tech's bar has no More.
  // The Messages icon's badge: conversations with an unread reply. A failed read shows no badge rather than stopping the page.
  const unread = await unreadMessages()
  return (
    <AdminShell current={sectionOf(pathname)} user={{ initials, name }} tech={principal.role === "tech"} noMore={principal.role === "tech"} onSignOut={onSignOut} onSearch={searchAdmin} banner={contactNobody() ? PRACTICE_MODE_BANNER : undefined} messages={{ actions: messageActions, unread: unread.ok ? unread.data : 0, readOnly: principal.role === "tech" }}>
      {children}
    </AdminShell>
  )
}
