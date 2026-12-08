import { route } from "@/api/core/route"
import { quotesView } from "@/api/v1/quotes/handlers"

export const GET = route(quotesView)
