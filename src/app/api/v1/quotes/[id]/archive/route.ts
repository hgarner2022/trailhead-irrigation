import { route } from "@/api/core/route"
import { quotesArchive } from "@/api/v1/quotes/handlers"

export const POST = route(quotesArchive)
