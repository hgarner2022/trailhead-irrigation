import { route } from "@/api/core/route"
import { requestsCreateJob } from "@/api/v1/requests/handlers"

export const POST = route(requestsCreateJob)
