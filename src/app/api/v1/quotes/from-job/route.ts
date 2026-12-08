import { route } from "@/api/core/route"
import { quotesCreateFromJob } from "@/api/v1/quotes/handlers"

export const POST = route(quotesCreateFromJob)
