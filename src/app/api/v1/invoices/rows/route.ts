import { route } from "@/api/core/route"
import { invoicesRows } from "@/api/v1/invoices/handlers"

export const GET = route(invoicesRows)
