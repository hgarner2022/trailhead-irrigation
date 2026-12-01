import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { FIELD_COLUMN } from "./field-kit"

// The ONE sticky bar (docs/DESIGN.md, "Field app"): at the bottom, in thumb reach, one primary that says exactly what it does, 64 high, full width and navy (white on navy is 11:1; the brand orange is 5:1 and stays for web CTAs), and at most one quiet secondary beside it.
// Order of the primary through a visit: On my way, Arrived, Mark done, Collect. The shell (`FieldShell`) pins it with the tab bar under it, so the page scrolls under both and nothing needs padding. A `note` is one line above the buttons.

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
  return (
    <div data-slot="field-action-bar" className={cn("border-t border-border bg-background pt-3 pb-3", className)}>
      <div className={cn(FIELD_COLUMN, "flex flex-col gap-3")}>
        {note && <p className="type-field-meta text-foreground">{note}</p>}
        <div className={cn("grid gap-3", secondary ? "grid-cols-[1fr_2fr]" : "grid-cols-1")}>
          {secondary && (
            <Button size="field-primary" variant="outline" className="w-full" onClick={secondary.onClick} disabled={secondary.disabled}>
              {secondary.label}
            </Button>
          )}
          <Button size="field-primary" className="w-full bg-navy text-white hover:bg-navy-light" onClick={primary.onClick} disabled={primary.disabled}>
            {primary.label}
          </Button>
        </div>
      </div>
    </div>
  )
}
