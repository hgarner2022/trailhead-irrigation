"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

// The account menu at the far right of the account header (docs/plans/2026-11-18-customer-portal-v2-design.md, section 3): the customer's first name, no "Hi,", and under it
// "Open the admin" for staff and Sign out; Details is a tab, so the menu never repeats it. Pure props; `onSignOut` is the server action the Sign out form submits.

export interface AccountMenuProps {
  firstName: string
  /** the signed-in person also works here: the menu links to /admin */
  isStaff?: boolean
  onSignOut?: () => void | Promise<void>
  className?: string
}

export function AccountMenu({ firstName, isStaff = false, onSignOut, className }: AccountMenuProps) {
  return (
    <div data-slot="account-menu" className={cn(className)}>
      {/* not modal: the trigger stays reachable while the menu is open, and axe does not flag the page behind it as aria-hidden with a focusable trigger */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className="flex min-h-(--control-touch) items-center gap-1 rounded-lg px-2 py-2 type-option text-navy hover:bg-stone">
          {firstName}
          <ChevronDown aria-hidden className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {isStaff && <AccountMenuLink href="/admin" className="cursor-pointer type-ui-body">Open the admin</AccountMenuLink>}
          <AccountSignOut action={onSignOut} className="cursor-pointer type-ui-body">Sign out</AccountSignOut>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

// The rows both account menus are made of (Dec 27 2026, the component audit: the customer's `AccountMenu` and the office's `AdminAccountMenu` each
// typed these). One menu shape, two item lists: a row that goes somewhere, and Sign out, which is a form so the server action runs.

/** A menu row that is a link. */
export function AccountMenuLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <DropdownMenuItem asChild className={className}>
      <Link href={href}>{children}</Link>
    </DropdownMenuItem>
  )
}

/** Sign out: the menu stays mounted until the redirect, because closing on select could unmount the form before it submits. */
export function AccountSignOut({ action, className, children }: { action?: () => void | Promise<void>; className?: string; children: ReactNode }) {
  return (
    <form action={action}>
      <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
        <button type="submit" className={cn("w-full", className)}>
          {children}
        </button>
      </DropdownMenuItem>
    </form>
  )
}
