"use client"

import { ChevronDown, CircleHelp, LogOut, UserRound, UsersRound, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AccountMenuLink, AccountSignOut } from "./AccountMenu"
import { PersonAvatar } from "./PersonAvatar"

// The admin's account menu (docs/plans/2026-11-19-navigation-design.md): the person's name, then Profile, Help, Open as customer (only for a staff
// member whose email is also a customer's) and Sign out. A row with no address is not drawn. Sign out lives here and nowhere else in the admin.
// Two placements: "bar" (the phone's top bar, initials only with `compact`) and "rail" (the laptop: the footer of the navy rail, bottom left, avatar and
// first name, the avatar alone when the rail collapses to icons, the menu opening upward; Hannah, Nov 20 2026). Pure props; `onSignOut` is the layout's
// server action.

export interface AdminAccountMenuProps {
  /** `photo` is their picture; the initials stand in without one */
  user: { initials: string; name: string; photo?: string | null }
  profileHref?: string
  helpHref?: string
  /** set only when the signed-in email is also a customer's */
  customerHref?: string
  onSignOut?: () => void | Promise<void>
  /** "bar" in the top bar (default); "rail" as the navy rail's footer, on the sidebar tokens, opening upward */
  placement?: "bar" | "rail"
  /** initials only, for a phone */
  compact?: boolean
  className?: string
  /** rows before Sign out that act in place (the field app's Notifications) */
  extras?: { id: string; label: string; icon: LucideIcon; onSelect: () => void }[]
}

const ITEM = "min-h-(--control-touch) cursor-pointer type-ui-body"

export function AdminAccountMenu({ user, profileHref, helpHref, customerHref, onSignOut, placement = "bar", compact = false, className, extras = [] }: AdminAccountMenuProps) {
  const rail = placement === "rail"
  return (
    <div data-slot="admin-account-menu" data-placement={placement} className={cn(rail ? "min-w-0" : "shrink-0", className)}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label={`Account, ${user.name}`}
          className={cn(
            "flex min-h-(--control-touch) items-center gap-2 rounded-lg px-1.5 outline-hidden focus-visible:ring-2",
            rail
              ? "w-full text-white ring-sidebar-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[state=open]:bg-sidebar-accent group-data-[collapsible=icon]:w-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
              : "text-navy hover:bg-stone focus-visible:ring-ring",
          )}
        >
          <PersonAvatar size="sm" name={user.name} initials={user.initials} photo={user.photo} colour={rail ? "rail" : undefined} />
          {!compact && <span className={cn("font-display type-ui-large leading-none", rail && "min-w-0 flex-1 truncate text-left group-data-[collapsible=icon]:hidden")}>{user.name}</span>}
          <ChevronDown aria-hidden className={cn("size-4", rail && "shrink-0 rotate-180 group-data-[collapsible=icon]:hidden")} />
        </DropdownMenuTrigger>
        <DropdownMenuContent side={rail ? "top" : "bottom"} align={rail ? "start" : "end"} className="min-w-52">
          <DropdownMenuLabel className="font-display type-ui-large text-navy">{user.name}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {profileHref && <AccountMenuLink href={profileHref} className={ITEM}><UserRound aria-hidden />Profile</AccountMenuLink>}
          {helpHref && <AccountMenuLink href={helpHref} className={ITEM}><CircleHelp aria-hidden />Help</AccountMenuLink>}
          {customerHref && <AccountMenuLink href={customerHref} className={ITEM}><UsersRound aria-hidden />Open as customer</AccountMenuLink>}
          {extras.map(({ id, label, icon: Icon, onSelect }) => (
            <DropdownMenuItem key={id} className={ITEM} onSelect={onSelect}>
              <Icon aria-hidden />
              {label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <AccountSignOut action={onSignOut} className={ITEM}><LogOut aria-hidden />Sign out</AccountSignOut>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
