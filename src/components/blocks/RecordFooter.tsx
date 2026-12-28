"use client"

import Link from "next/link"
import { MoreHorizontal } from "lucide-react"
import { useContext, useSyncExternalStore } from "react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { FooterSlotContext } from "./record-slot"

// The footer of a record panel (docs/DESIGN.md, "The recipe"): left to right one filled primary, up to two outlines, a More menu and one
// destructive ghost at the far right. A button either acts at once (with ten seconds of Undo, which the caller's action raises) or
// opens one dialog; nothing in the footer grows a form. On a phone (below sm) the footer is ONE row: the primary takes the width and More is an icon-sized button beside it; the outlines and the ghost destructive fold into More, so the bar is one button tall. The buttons use px-4 (the destructive ghost px-2, its hover
// fill is the only edge) so a state with four buttons and a destructive one still fits one row at the panel's default 480px width. Pure props: the caller says which
// buttons the record's state allows (`footerPlan`, `visitFooterPlan`) and what each does.

export interface FooterAction {
  label: string
  onClick?: () => void
  /** a link instead of an action: Open job */
  href?: string
  /** the link leaves the app and opens in a new tab: Open in Stripe */
  external?: boolean
  /** the id of the line that says why the action is off, read aloud with it */
  describedBy?: string
  disabled?: boolean
}

export interface RecordFooterProps {
  primary?: FooterAction
  secondary?: [FooterAction] | [FooterAction, FooterAction]
  /** the phone app: the first outline stays a visible button beside the primary on a phone too (Not complete beside Mark complete), not only in More */
  phoneSecondary?: boolean
  more?: readonly FooterAction[]
  destructive?: FooterAction
  /** the destructive action goes last in the More menu, in red, instead of a ghost button (the page header's actions, where room is short) */
  destructiveInMenu?: boolean
  /** the primary is drawn by the panel's body (beat two): leave a place for it */
  slot?: boolean
  className?: string
}

function Act({ action, variant, className }: { action: FooterAction; variant: "default" | "outline" | "ghost"; className?: string }) {
  const cls = cn("min-h-(--control-touch) px-4", className)
  if (action.href && !action.disabled)
    return (
      <Button variant={variant} className={cls} asChild>
        {action.external ? (
          <a href={action.href} target="_blank" rel="noreferrer">
            {action.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          <Link href={action.href}>{action.label}</Link>
        )}
      </Button>
    )
  return (
    <Button type="button" variant={variant} className={cls} disabled={action.disabled} aria-describedby={action.describedBy} onClick={action.onClick}>
      {action.label}
    </Button>
  )
}

const WIDE = "(min-width: 640px)"
const canMatch = () => typeof window !== "undefined" && typeof window.matchMedia === "function"
const subscribeWide = (cb: () => void) => {
  if (!canMatch()) return () => undefined
  const q = window.matchMedia(WIDE)
  q.addEventListener("change", cb)
  return () => q.removeEventListener("change", cb)
}
/** sm and up: the menu opens from the button's left edge as it always did; on a phone it opens from the right, beside the icon. */
const useWide = () => useSyncExternalStore(subscribeWide, () => !canMatch() || window.matchMedia(WIDE).matches, () => true)

export function RecordFooter({ primary, secondary, more = [], destructive, destructiveInMenu, slot, className, phoneSecondary }: RecordFooterProps) {
  const alone = !primary && !slot
  const holder = useContext(FooterSlotContext)
  const inMenu = Boolean(destructiveInMenu && destructive)
  const wide = useWide()
  // from sm up the More button exists only when the menu holds something there (the outlines and the ghost destructive are buttons)
  const deskMenu = more.length > 0 || inMenu
  return (
    <div data-slot="record-footer" className={cn("flex w-full items-center gap-2 sm:flex-wrap", className)}>
      {primary && <Act action={primary} variant="default" className="min-w-0 flex-1 sm:flex-none sm:w-auto" />}
      {slot && <span ref={holder?.setElement} data-slot="record-footer-slot" className="contents" />}
      {secondary?.slice(0, 2).map((a, i) => <Act key={a.label} action={a} variant="outline" className={phoneSecondary && i === 0 ? "shrink-0 text-navy" : "hidden sm:inline-flex"} />)}
      {(more.length > 0 || inMenu || (secondary?.length ?? 0) > 0 || Boolean(destructive)) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" aria-label="More" className={cn("shrink-0 px-3 sm:px-4", !deskMenu && "sm:hidden", alone && "max-sm:flex-1")}>
              {/* with no primary the phone's row would be a lone icon: the button says its name and takes the row */}
              <MoreHorizontal aria-hidden className={cn("size-5 sm:hidden", alone && "hidden")} />
              <span className={cn("sm:inline", !alone && "hidden")}>More</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={wide ? "start" : "end"}>
            {secondary?.slice(0, 2).map((a, i) => (
              <DropdownMenuItem key={`s-${a.label}`} disabled={a.disabled} onSelect={a.onClick} asChild={Boolean(a.href && !a.disabled)} className={cn("min-h-(--control-touch) sm:hidden", phoneSecondary && i === 0 && "hidden")}>
                {a.href && !a.disabled ? <Link href={a.href}>{a.label}</Link> : a.label}
              </DropdownMenuItem>
            ))}
            {more.map((a) =>
              a.href && !a.disabled ? (
                <DropdownMenuItem key={a.label} asChild className="min-h-(--control-touch)">
                  {a.external ? (
                    <a href={a.href} target="_blank" rel="noreferrer">
                      {a.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <Link href={a.href}>{a.label}</Link>
                  )}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem key={a.label} disabled={a.disabled} onSelect={a.onClick} className="min-h-(--control-touch)">
                  {a.label}
                </DropdownMenuItem>
              ),
            )}
            {destructive && (
              <DropdownMenuItem disabled={destructive.disabled} onSelect={destructive.onClick} className={cn("min-h-(--control-touch) text-destructive focus:text-destructive", !inMenu && "sm:hidden")}>
                {destructive.label}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {destructive && !inMenu && <Act action={destructive} variant="ghost" className="ml-auto hidden px-2 text-destructive hover:text-destructive sm:inline-flex" />}
    </div>
  )
}
