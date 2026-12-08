import { ACCOUNT_JOURNEYS } from "./journeys-account"
import { BOOKING_JOURNEYS } from "./journeys-booking"
import { MORE_JOURNEYS } from "./journeys-more"
import type { Journey } from "./review-steps"

// Part 1 of Start here and the whole of Journeys / Customer journeys: the nine journeys a customer takes, numbered in the order they meet them.
export const CUSTOMER_JOURNEYS: Journey[] = [...BOOKING_JOURNEYS, ...ACCOUNT_JOURNEYS, ...MORE_JOURNEYS]

export const JOURNEYS_INTRO = "Nine journeys, in the order a customer meets them. Each link opens the screen; the line after it says what to look at, and a marked note says what the journeys audit fixed or left open."
