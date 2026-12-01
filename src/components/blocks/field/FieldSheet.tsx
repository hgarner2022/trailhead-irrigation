"use client"

import type { ReactNode } from "react"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import type { BarAction } from "./ActionBar"
import { FIELD_PRIMARY } from "./field-kit"

// The field's bottom sheet (docs/DESIGN.md, "Field app"): every choice that is not the screen's one action opens here (Collect, Not done, Book a job, Send a quote). A title, a body that scrolls, and a pinned footer
// with the one primary (64) and an optional quiet Close. Radix handles the focus, the Escape key and the overlay.

export interface FieldSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  primary?: BarAction
  children: ReactNode
}

export function FieldSheet({ open, onOpenChange, title, description, primary, children }: FieldSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" data-slot="field-sheet" className="mx-auto max-h-[92dvh] w-full max-w-lg gap-0 rounded-t-xl p-0">
        <SheetHeader className="gap-1 px-4 pt-5 pb-3 text-left">
          <SheetTitle className="type-field-title text-navy">{title}</SheetTitle>
          <SheetDescription className={description ? "type-field-body text-foreground" : "sr-only"}>{description ?? title}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-4">{children}</div>
        {primary && (
          <SheetFooter className="border-t border-border bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <Button size="field-primary" className={`w-full ${FIELD_PRIMARY}`} onClick={primary.onClick} disabled={primary.disabled}>
              {primary.label}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
