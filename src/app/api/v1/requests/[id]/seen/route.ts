import { route } from "@/api/core/route"
import { requestsMarkSeen } from "@/api/v1/requests/handlers"

export const POST = route(requestsMarkSeen)
