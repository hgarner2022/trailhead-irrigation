"use client"

import type { ReactNode } from "react"
// the title and the line under it are Radix's own parts, so they keep the phone app's type roles (the shared SheetTitle sets its own size)
import { Dialog } from "radix-ui"
import { Sheet, SheetClose, SheetContent } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import type { BarAction } from "./ActionBar"

// The field's ONE sheet (Hannah, Dec 1 2026: "what is all this"): every choice that is not the screen's one action opens here (Collect, Not complete, On my way, Book a job, Send a quote, Create). Top to bottom: a grabber,
// a short title in plain words, an optional ONE-line consequence under it in smaller text (`description`), the body (radio rows or fields, scrolls), ONE primary (56) whose label is never the title's, and a quiet Cancel.
// A light veil, not a black one: the screen under it stays readable. Radix does the focus, Escape and the overlay press.

export interface FieldSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** the one-line consequence, shown once under the title */
  description?: string
  primary?: BarAction
  /** the primary as a node of its own (the office's split button in Not complete and Move) */
  primaryNode?: ReactNode
  /** a plain row under the primary for the other way ("Start without notifying") */
  secondary?: BarAction
  /** the quiet button under the primary; "Cancel" unless a screen says otherwise, `false` for none */
  cancel?: string | false
  children: ReactNode
}

export function FieldSheet({ open, onOpenChange, title, description, primary, primaryNode, secondary, cancel = "Cancel", children }: FieldSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* the shared bottom sheet (ui/sheet), with the phone app's own width, veil and shadow: one sheet implementation, Dec 27 2026 */}
      <SheetContent
        side="bottom"
        showCloseButton={false}
        data-slot="field-sheet"
        tabIndex={-1}
        // the sheet itself takes the focus when it opens: its first row or its primary never opens with a ring round it (the ring is for the keyboard)
        onOpenAutoFocus={(e) => (e.preventDefault(), (e.currentTarget as HTMLElement).focus())}
        overlayClassName="bg-navy/30"
        className="mx-auto max-h-[88dvh] w-full max-w-(--page-phone) gap-0 rounded-t-lg border-t-0 shadow-(--shadow-sheet) outline-hidden"
      >
          <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-border" />
          <div className="flex flex-col gap-1 px-4 pt-3 pb-3 text-left">
            <Dialog.Title className="type-admin-card text-navy">{title}</Dialog.Title>
            <Dialog.Description className={description ? "type-admin-meta text-muted-foreground" : "sr-only"}>{description ?? title}</Dialog.Description>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-4">{children}</div>
          {(primary || primaryNode || cancel) && (
            <div className="flex flex-col gap-1 border-t border-border bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
              {primaryNode}
              {primary && (
                <Button size="lg" className="w-full" onClick={primary.onClick} disabled={primary.disabled}>
                  {primary.label}
                </Button>
              )}
              {secondary && (
                <Button size="lg" variant="outline" className="w-full" onClick={secondary.onClick} disabled={secondary.disabled}>
                  {secondary.label}
                </Button>
              )}
              {cancel && (
                <SheetClose asChild>
                  <Button size="lg" variant="ghost" className="w-full text-navy">
                    {cancel}
                  </Button>
                </SheetClose>
              )}
            </div>
          )}
      </SheetContent>
    </Sheet>
  )
}
