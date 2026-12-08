import { route } from "@/api/core/route"
import { quotesUpdateLines } from "@/api/v1/quotes/handlers"

export const PATCH = route(quotesUpdateLines)
