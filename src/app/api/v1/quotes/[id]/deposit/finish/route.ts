import { route } from "@/api/core/route"
import { quotesFinishDeposit } from "@/api/v1/quotes/handlers"

export const POST = route(quotesFinishDeposit)
