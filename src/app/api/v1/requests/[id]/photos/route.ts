import { route } from "@/api/core/route"
import { requestsAddPhoto, requestsPhotos } from "@/api/v1/photos/request-handlers"

export const GET = route(requestsPhotos)
export const POST = route(requestsAddPhoto)
