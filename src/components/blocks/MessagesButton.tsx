"use client"

import { MessageSquare } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

// The Messages icon in the admin's top bar, beside Search: it opens the shared inbox in the one panel, with the count of conversations that have an
// unread reply as a red badge (Jobber's message icon). 44px on every width. Presentational; the shell owns what opening does.

export interface MessagesButtonProps {
  unread: number
  onClick: () => void
  className?: string
}

export function MessagesButton({ unread, onClick, className }: MessagesButtonProps) {
  return (
    <Button type="button" variant="outline" size="icon" aria-label={unread > 0 ? `Messages, ${unread} unread` : "Messages"} onClick={onClick} className={cn("relative min-h-11 min-w-11 shrink-0 text-muted-foreground", className)}>
      <MessageSquare className="size-4" aria-hidden />
      {unread > 0 && (
        <span data-slot="messages-badge" aria-hidden className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 type-admin-dense font-semibold leading-none text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Button>
  )
}
