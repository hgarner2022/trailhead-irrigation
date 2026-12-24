import { publicApiEnabled } from "@/lib/flags"
import { publicNotFound } from "@/api/public/serve"
import { publicOpenapiDocument } from "@/api/public/openapi"
import { db } from "@/db"
import { loadBrakeLimits } from "@/lib/settings/server/booking-limits"

export const dynamic = "force-dynamic"

export const GET = async () => (publicApiEnabled() ? Response.json(publicOpenapiDocument(await loadBrakeLimits(db))) : publicNotFound())
