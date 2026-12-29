import { route } from "@/api/core/route"
import { peopleMe, peopleUpdateMe } from "@/api/v1/people/handlers"

export const GET = route(peopleMe)
export const PATCH = route(peopleUpdateMe)
