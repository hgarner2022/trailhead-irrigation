"use client"

import { useCompany } from "@/components/blocks/company-context"
import { saveFailedLine } from "@/lib/settings/company"
import { useState, useTransition } from "react"
import { MarketingSwitches } from "./MarketingSwitches"
import type { SaveResult } from "./DetailsForms"

// Details, "Marketing": the prototype's one switch (`MarketingSwitches`, Tips and offers by email) with its save. The switch flips at once; the server action records the change (a consent
// record, `consent.setEmailMarketing`), and a refusal puts it back and says so in the words the other Details saves use. Turning it off is the withdrawal. The page keys it by its saved state, so a fresh read remounts it. The page gives it `key` its saved state, so a fresh read remounts it.


export function DetailsMarketing({ on: given, onChange }: { on: boolean; onChange: (on: boolean) => Promise<SaveResult> | SaveResult }) {
  const [on, setOn] = useState(given)
  const [failed, setFailed] = useState<string | null>(null)
  const [, start] = useTransition()
  const company = useCompany()
  const change = (next: boolean) => {
    setOn(next)
    setFailed(null)
    start(async () => {
      try {
        const out = await onChange(next)
        if (out && out.ok === false) {
          setOn(!next)
          setFailed(out.message)
        }
      } catch {
        setOn(!next)
        setFailed(saveFailedLine(company))
      }
    })
  }
  return (
    <div data-slot="details-marketing">
      <MarketingSwitches email={on} onEmail={change} />
      {failed && (
        <p role="alert" className="text-base text-destructive">
          {failed}
        </p>
      )}
    </div>
  )
}
