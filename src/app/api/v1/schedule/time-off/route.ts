import { route } from "@/api/core/route"
import { scheduleTimeOffList, scheduleTimeOffAdd } from "@/api/v1/schedule/time-off"

export const GET = route(scheduleTimeOffList)
export const POST = route(scheduleTimeOffAdd)
