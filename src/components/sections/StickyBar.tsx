"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { Phone } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Company } from "@/lib/settings/company"
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"

// Phone-only bottom bar with the two actions that convert on mobile.
// Hidden on the pages that carry a form, so it can never sit on top of a
// submit button (a Jobber form hidden under a bar is a bug we've shipped
// before). Rendered on the server so it never pops in after load.
// The new booking form has its own layout (the (booking) group), where this bar is not rendered at all.
const HIDDEN_ON = ["/book", "/contact", "/aeration"]

/** The phone comes from the company's details (Settings), handed in by the layout (`loadSiteFacts`); Book Online is the one booking helper's plain link (src/lib/booking-links.ts), /book while APP_BOOKING_LINKS is off.
 * `pageHrefs` (only with the switch on) is the link of each page whose own button starts from one service: that button is hidden on a phone, so the bar goes where it goes. */
export function StickyBar({ company, bookHref = bookLink(BOOK_LINKS_OFF), pageHrefs }: { company: Pick<Company, "phoneTel">; bookHref?: string; pageHrefs?: Readonly<Record<string, string>> }) {
  const pathname = usePathname()
  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null

  return (
    <>
      {/* Spacer so the footer is never buried under the fixed bar. */}
      <div className="h-16 lg:hidden" aria-hidden="true" />
      <div
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 backdrop-blur-sm"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="container-padding-x mx-auto flex items-center gap-3 h-16">
          <a
            href={company.phoneTel}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "flex-1 border-navy/30 text-navy")}
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            Call
          </a>
          <Link href={pageHrefs?.[pathname] ?? bookHref} className={cn(buttonVariants({ size: "lg" }), "flex-[1.4]")}>
            Book Online
          </Link>
        </div>
      </div>
    </>
  )
}
