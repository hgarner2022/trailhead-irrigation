import { route } from "@/api/core/route"
import { conversationsGet } from "@/api/v1/conversations/handlers"

export const GET = route(conversationsGet)
