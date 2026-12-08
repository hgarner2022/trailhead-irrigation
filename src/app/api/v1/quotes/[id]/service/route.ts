import { route } from "@/api/core/route"
import { quotesChangeService } from "@/api/v1/quotes/handlers"

export const PATCH = route(quotesChangeService)
