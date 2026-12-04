import { route } from "@/api/core/route"
import { conversationsMarkUnread } from "@/api/v1/conversations/handlers"

export const POST = route(conversationsMarkUnread)
