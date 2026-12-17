import { route } from "@/api/core/route"
import { bookingsKnownAddress } from "@/api/v1/bookings/handlers"

export const POST = route(bookingsKnownAddress)
