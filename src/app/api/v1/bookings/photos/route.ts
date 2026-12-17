import { route } from "@/api/core/route"
import { bookingsAddPhoto } from "@/api/v1/photos/request-handlers"

export const POST = route(bookingsAddPhoto)
