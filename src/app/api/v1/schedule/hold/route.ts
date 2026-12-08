import { route } from "@/api/core/route"
import { scheduleHold } from "@/api/v1/schedule/handlers"

export const POST = route(scheduleHold)
