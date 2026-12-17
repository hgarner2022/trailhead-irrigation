import { route } from "@/api/core/route"
import { quotesStartDeposit } from "@/api/v1/quotes/handlers"

export const POST = route(quotesStartDeposit)
