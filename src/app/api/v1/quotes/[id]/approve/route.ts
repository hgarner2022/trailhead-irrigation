import { route } from "@/api/core/route"
import { quotesApprove } from "@/api/v1/quotes/handlers"

export const POST = route(quotesApprove)
