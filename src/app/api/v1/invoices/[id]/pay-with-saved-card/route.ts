import { route } from "@/api/core/route"
import { invoicesPayWithSavedCard } from "@/api/v1/invoices/handlers"

export const POST = route(invoicesPayWithSavedCard)
