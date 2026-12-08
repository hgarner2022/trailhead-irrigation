import { route } from "@/api/core/route"
import { quotesGet } from "@/api/v1/quotes/handlers"

export const GET = route(quotesGet)
