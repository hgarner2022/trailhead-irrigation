import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useFieldColumn } from "./field-column"
import { Grid } from "@/components/ui/grid"

// The ONE pinned bar (docs/DESIGN.md, "Field app"): at the bottom, in thumb reach, the admin's filled orange button at 48, full width, saying exactly what it does, with the phone's safe-area padding under the tab bar's. At most one
// outline secondary beside it. Order of the primary through a visit: On my way, Mark complete, Collect. A `note` is one line above the buttons.

/** the round "+" sits in the bar's row at the right while the frame shows it */
const FAB_ROOM = "[[data-slot=field-app]:has([data-slot=field-fab])_&]:pr-[5.5rem]"

export interface BarAction {
  label: ReactNode
  onClick?: () => void
  disabled?: boolean
}

export interface ActionBarProps {
  primary: BarAction
  secondary?: BarAction
  note?: ReactNode
  className?: string
}

export function ActionBar({ primary, secondary, note, className }: ActionBarProps) {
  const { bar } = useFieldColumn()
  return (
    <div data-slot="field-action-bar" className={cn("border-t border-border bg-background py-3", className)}>
      <div className={cn(bar, "flex flex-col gap-2", FAB_ROOM)}>
        {note && <p className="type-admin-meta text-muted-foreground">{note}</p>}
        <Grid columns={secondary ? "one-two" : undefined} gap="sm" align="stretch">
          {secondary && (
            <Button size="lg" variant="outline" className="w-full" onClick={secondary.onClick} disabled={secondary.disabled}>
              {secondary.label}
            </Button>
          )}
          <Button size="lg" className="w-full" onClick={primary.onClick} disabled={primary.disabled}>
            {primary.label}
          </Button>
        </Grid>
      </div>
    </div>
  )
}

/** The pinned bar around the office's own footer (`RecordFooter`): the same buttons as the visit panel, at the phone's 48 and in thumb reach. */
export function PinnedBar({ children, className }: { children: ReactNode; className?: string }) {
  const { bar } = useFieldColumn()
  return (
    <div data-slot="field-action-bar" className={cn("border-t border-border bg-background py-3 [&_[data-slot=record-footer-slot]>div]:w-full [&_a]:min-h-(--control-lg) [&_button]:min-h-(--control-lg)", className)}>
      <div className={cn(bar, FAB_ROOM)}>{children}</div>
    </div>
  )
}
