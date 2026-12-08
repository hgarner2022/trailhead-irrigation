import { route } from "@/api/core/route"
import { requestsCreate, requestsList } from "@/api/v1/requests/handlers"

export const POST = route(requestsCreate)
export const GET = route(requestsList)
