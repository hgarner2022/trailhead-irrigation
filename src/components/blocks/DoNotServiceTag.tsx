import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Notice } from "./Notice"

// "Do not service" (Hannah, Nov 20 2026, docs/plans/2026-11-19-customer-status-research.md, answer 5): a mark only, set by a checkbox in Edit
// details with an optional reason that stays in the history and is never shown to the customer. It blocks nothing. It shows as a small red tag
// wherever the customer shows (the customer's header, a Customers list row, a Cmd+K hit) and as a red dot on a customer chip; New job shows the
// line under the customer it was picked for. Red here is the one warning the app has for a person, so it is the destructive tone of the one label chip (`Badge`, tone `bad`),
// square-cornered where a status pill is round. Pure render, server component.

export const DO_NOT_SERVICE = "Do not service"

export function DoNotServiceTag({ reason, size = "md", className }: { reason?: string; size?: "sm" | "md"; className?: string }) {
  return (
    <Badge
      variant="bad"
      data-slot="do-not-service-tag"
      title={reason ? `${DO_NOT_SERVICE}: ${reason}` : DO_NOT_SERVICE}
      className={cn("whitespace-nowrap font-semibold", size === "sm" ? "px-1.5 py-0.5 text-(length:--type-admin-dense) leading-[1.3]" : "px-2 py-1 text-(length:--type-admin-body) leading-normal", className)}
    >
      {DO_NOT_SERVICE}
    </Badge>
  )
}

/** The warning under the customer New job picked: it names the reason and says the job can still be added. */
export function DoNotServiceLine({ reason, className }: { reason?: string; className?: string }) {
  return (
    <Notice tone="error" role="status" data-slot="do-not-service-line" className={className}>
      Marked {DO_NOT_SERVICE}
      {reason ? `: ${reason}` : ""}. You can still add the job.
    </Notice>
  )
}
