import { EmptyState } from "@/components/blocks/EmptyState"
import { TextRyan } from "@/components/blocks/TextRyan"
import { Button } from "@/components/ui/button"
import { textRyanHref } from "@/lib/portal/words"

// What a customer's page says when it broke on our side (an error boundary, not a missing page): the compass drawing at page size, one title, an optional line, Try again,
// and the way to a person, Text Ryan and Call Ryan, the same pair AccountNotFound and PayNotFound end on. Nothing new moves; the drawing is TrailIcon's own and is off under
// reduced motion. `onRetry` is the boundary's `reset`. Pure props, no server code, so a client error.tsx can render it.

/** The title of every customer error screen (approved Nov 30 2026, docs/UX_WRITING.md). */
export const CUSTOMER_ERROR_TITLE = "Something went wrong"
/** PROPOSAL (new words): what Text Ryan opens the customer's messages with. */
export const CUSTOMER_ERROR_TEXT = "Hi Ryan, a page on your website did not load."

export interface CustomerErrorProps {
  title?: string
  /** one sentence under the title; left out by the route boundaries (the title and the buttons say it all) */
  line?: string
  /** the boundary's `reset`: asks the route to render again */
  onRetry: () => void
  className?: string
}

export function CustomerError({ title = CUSTOMER_ERROR_TITLE, line, onRetry, className }: CustomerErrorProps) {
  return (
    <EmptyState
      scene="compass"
      size="page"
      titleAs="h1"
      title={title}
      line={line}
      className={className}
      action={
        <div className="space-y-4">
          <Button size="lg" onClick={onRetry}>
            Try again
          </Button>
          <TextRyan textHref={textRyanHref(CUSTOMER_ERROR_TEXT)} why={false} quiet />
        </div>
      }
    />
  )
}
