import { route } from "@/api/core/route"
import { quotesDecline } from "@/api/v1/quotes/handlers"

export const POST = route(quotesDecline)
