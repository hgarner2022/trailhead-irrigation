import { route } from "@/api/core/route"
import { bookingsPassDays } from "@/api/v1/bookings/handlers"

export const GET = route(bookingsPassDays)
