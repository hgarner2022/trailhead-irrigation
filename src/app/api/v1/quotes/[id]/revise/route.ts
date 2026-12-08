import { route } from "@/api/core/route"
import { quotesRevise } from "@/api/v1/quotes/handlers"

export const POST = route(quotesRevise)
