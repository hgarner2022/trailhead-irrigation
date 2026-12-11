import { route } from "@/api/core/route"
import { checklistUpdate } from "@/api/v1/checklist/handlers"

export const PATCH = route(checklistUpdate)
