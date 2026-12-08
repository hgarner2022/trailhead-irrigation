import { route } from "@/api/core/route"
import { quotesMarkApproved } from "@/api/v1/quotes/handlers"

export const POST = route(quotesMarkApproved)
