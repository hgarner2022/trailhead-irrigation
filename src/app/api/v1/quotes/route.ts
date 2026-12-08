import { route } from "@/api/core/route"
import { quotesCreate, quotesList } from "@/api/v1/quotes/handlers"

export const POST = route(quotesCreate)
export const GET = route(quotesList)
