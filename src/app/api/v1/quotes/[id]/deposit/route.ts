import { route } from "@/api/core/route"
import { quotesSetDeposit } from "@/api/v1/quotes/handlers"

export const PATCH = route(quotesSetDeposit)
