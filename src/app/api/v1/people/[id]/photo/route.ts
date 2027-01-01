import { route } from "@/api/core/route"
import { peopleRemovePhoto, peopleSetPhoto } from "@/api/v1/people/photo"

export const POST = route(peopleSetPhoto)
export const DELETE = route(peopleRemovePhoto)
