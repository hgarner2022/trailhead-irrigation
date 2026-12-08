import { route } from "@/api/core/route"
import { requestsSendQuote } from "@/api/v1/requests/handlers"

export const POST = route(requestsSendQuote)
