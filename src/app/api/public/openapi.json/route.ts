import { publicApiEnabled } from "@/lib/flags"
import { publicNotFound } from "@/api/public/serve"
import { publicOpenapiDocument } from "@/api/public/openapi"

export const dynamic = "force-dynamic"

export const GET = () => (publicApiEnabled() ? Response.json(publicOpenapiDocument()) : publicNotFound())
