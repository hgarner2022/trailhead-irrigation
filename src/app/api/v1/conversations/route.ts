import { route } from "@/api/core/route"
import { conversationsList } from "@/api/v1/conversations/handlers"

export const GET = route(conversationsList)
