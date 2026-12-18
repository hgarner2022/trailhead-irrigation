import { route } from "@/api/core/route"
import { invoicesResend } from "@/api/v1/invoices/handlers"

export const POST = route(invoicesResend)
