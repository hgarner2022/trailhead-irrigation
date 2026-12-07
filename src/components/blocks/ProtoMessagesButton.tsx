import { MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"

/** The Messages icon in the top bar with the count of conversations that wait for a reply (a red dot's number, as the phone's Messages tab counts them). The prototypes' own button; the live admin's is `MessagesButton`. */
export function ProtoMessagesButton({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <Button type="button" variant="outline" size="touch-icon" aria-label={count > 0 ? `Messages, ${count} unread` : "Messages"} onClick={onOpen} className="relative shrink-0 text-navy">
      <MessageSquare className="size-4" aria-hidden />
      {count > 0 && (
        <span data-slot="messages-count" aria-hidden className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 type-admin-dense font-semibold leading-5 text-white tabular-nums">
          {count}
        </span>
      )}
    </Button>
  )
}
