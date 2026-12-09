import { QuoteScreen } from "./QuoteScreen"
import { NO_DEPOSIT } from "./quote-view"

// What /quote/* says when the link is wrong, old or for a quote that does not exist: the prototype's own "link old or wrong" page. Pure render, server component.
export function QuoteNotFound() {
  return <QuoteScreen quote={NO_DEPOSIT} status="old-link" />
}
