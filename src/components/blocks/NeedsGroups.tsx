import { Bell, ChevronRight, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Stack } from "@/components/ui/grid"
import { formatMoney } from "@/lib/admin/metrics"
import { DISMISS_KINDS, needsView } from "@/lib/admin/needs-groups"
import { EmptyState } from "./EmptyState"
import { KINDS, NeedsAttention, type NeedsAttentionProps } from "./NeedsAttention"

// Home's Needs action as a short list (Hannah, Jan 1 2027: "Yes, build it"; docs/plans/2027-01-01-home-needs-action-research.md; after Jobber's To do and Housecall Pro's Open items): one line per kind of work with its
// count and, where every row says it, the dollars; the most urgent kind first. A line opens in place to its rows, which are `NeedsAttention`'s own rows with their own button, the longest waiting first. A row
// leaves when its work is done, so only a kind nothing else clears keeps Dismiss. News (a new pass, a customer's own booking, move or cancel, a quote's answer) is not work: it sits under the lines as one folded
// "Updates" line for fourteen days and is never dismissed. Native `details`, so it folds with no script and stays a server component.

export interface NeedsGroupsProps extends NeedsAttentionProps {
  /** ISO time the updates were last looked at: the ones after it are counted as new. Without it every update is new. */
  updatesSeenAt?: string
  /** the lines open on first render, by id (`needsView`'s group ids, or "updates") */
  defaultOpen?: readonly string[]
  /** Updates was opened: the host remembers the look (client hosts only) */
  onUpdatesOpen?: () => void
}

function Line({ id, icon: Icon, tone, label, count, money, note, open, onOpen, children }: { id: string; onOpen?: () => void; icon: LucideIcon; tone: string; label: string; count?: number; money?: string; note?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <li data-slot="needs-group" data-group={id}>
      <details className="group" open={open} onToggle={onOpen && ((e) => e.currentTarget.open && onOpen())}>
        <summary className="-mx-2 flex min-h-(--control-touch) cursor-pointer list-none items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tone)}>
            <Icon className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1 type-admin-body font-medium text-foreground">{label}</span>
          {note && <span className="shrink-0 type-admin-meta text-muted-foreground">{note}</span>}
          {money && <span className="shrink-0 type-admin-body tabular-nums text-muted-foreground">{money}</span>}
          {count !== undefined && <span data-slot="needs-count" className="min-w-8 shrink-0 text-right type-admin-body font-medium tabular-nums text-foreground">{count}</span>}
          <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
        </summary>
        <div className="pb-2 sm:pl-11">{children}</div>
      </details>
    </li>
  )
}

export function NeedsGroups({ items, now, updatesSeenAt, defaultOpen = [], onUpdatesOpen, className, ...rows }: NeedsGroupsProps) {
  const at = now ?? new Date().toISOString()
  const view = needsView(items, at, updatesSeenAt)
  const nothing = view.groups.length === 0 && view.single.length === 0
  return (
    <Stack gap="sm" data-slot="needs-groups" className={className}>
      {nothing ? (
        <EmptyState title="Nothing needs you." line="Failed cards, unscheduled jobs and late jobs show up here." />
      ) : (
        <ul className="divide-y divide-border">
          {view.groups.map((g) => (
            <Line key={g.id} id={g.id} icon={KINDS[g.kind].icon} tone={KINDS[g.kind].tone} label={g.label} count={g.rows.length} money={g.total === null ? undefined : formatMoney(g.total)} open={defaultOpen.includes(g.id)}>
              <NeedsAttention {...rows} items={g.rows} now={at} dismissKinds={DISMISS_KINDS} />
            </Line>
          ))}
          {view.single.length > 0 && (
            <li>
              <NeedsAttention {...rows} items={view.single} now={at} />
            </li>
          )}
        </ul>
      )}
      {view.updates.length > 0 && (
        <ul className="border-t border-border">
          <Line id="updates" icon={Bell} tone="bg-stone text-muted-foreground" label="Updates" note={view.fresh > 0 ? `${view.fresh} new` : undefined} open={defaultOpen.includes("updates")} onOpen={onUpdatesOpen}>
            <NeedsAttention {...rows} items={view.updates} now={at} onDismiss={undefined} noDismiss />
          </Line>
        </ul>
      )}
    </Stack>
  )
}
