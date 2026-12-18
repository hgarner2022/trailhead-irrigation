import { route } from "@/api/core/route"
import { passesInspectionDays } from "@/api/v1/passes/handlers"

export const GET = route(passesInspectionDays)
