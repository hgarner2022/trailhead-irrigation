import { route } from "@/api/core/route"
import { quotesSend } from "@/api/v1/quotes/handlers"

export const POST = route(quotesSend)
