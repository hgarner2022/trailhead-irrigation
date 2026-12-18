import { route } from "@/api/core/route"
import { customersDelete } from "@/api/v1/customers/delete"
import { customersGet, customersUpdate } from "@/api/v1/customers/handlers"

export const GET = route(customersGet)
export const PATCH = route(customersUpdate)
export const DELETE = route(customersDelete)
