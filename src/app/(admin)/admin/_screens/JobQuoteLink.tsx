"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { TextLink } from "@/components/blocks/TextLink"
import type { Outcome } from "./action-types"

/**
 * The one link from a job that reads Needs a quote (or Quote sent) to its quote: the Draft quote is made the first time it is pressed (`quotes.createFromJob`, which answers the same quote every time after) and the
 * quote's own page opens. What the API says when it refuses is the line under it. Client component.
 */
export function JobQuoteLink({ jobId, openQuote }: { jobId: string; openQuote: (jobId: string) => Promise<Outcome<{ id: string }>> }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState("")
  const press = async () => {
    setPending(true)
    setProblem("")
    const out = await openQuote(jobId)
    setPending(false)
    if (out.ok) router.push(`/admin/quotes/${encodeURIComponent(out.data.id)}`)
    else setProblem(out.message)
  }
  return (
    <span className="flex flex-col">
      <TextLink onClick={() => void press()} disabled={pending} className="self-start">
        Open quote
      </TextLink>
      {problem && (
        <span role="alert" className="type-admin-meta text-destructive">
          {problem}
        </span>
      )}
    </span>
  )
}
