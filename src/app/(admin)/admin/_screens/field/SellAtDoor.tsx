"use client"

import { FilePlus2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"

// Selling at the door (docs/plans/2026-12-02-field-app-holistic-design.md, 3.5a; Hannah, Dec 2 2026): the office's New job and New quote, one press each, prefilled with THIS customer and property (no customer step), so work the person
// just found can be scheduled or quoted before leaving. On the stop it follows the photos and notes; on Paid it sits under the next visit. Pure props.
export function SellAtDoor({ onNewJob, onNewQuote }: { onNewJob?: () => void; onNewQuote?: () => void }) {
  if (!onNewJob && !onNewQuote) return null
  return (
    <section aria-label="New job or New quote" data-slot="field-sell" className="grid grid-cols-2 gap-2">
      <Button type="button" variant="outline" size="touch" onClick={onNewJob} className="w-full bg-card">
        <Plus className="size-4" aria-hidden />
        New job
      </Button>
      <Button type="button" variant="outline" size="touch" onClick={onNewQuote} className="w-full bg-card">
        <FilePlus2 className="size-4" aria-hidden />
        New quote
      </Button>
    </section>
  )
}
