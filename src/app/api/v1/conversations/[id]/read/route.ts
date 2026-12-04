import { route } from "@/api/core/route"
import { conversationsMarkRead } from "@/api/v1/conversations/handlers"

export const POST = route(conversationsMarkRead)
