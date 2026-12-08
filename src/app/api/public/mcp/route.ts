import { handlePublicMcp } from "@/api/public/serve"

export const dynamic = "force-dynamic"

export const POST = (request: Request) => handlePublicMcp(request)
export const GET = (request: Request) => handlePublicMcp(request)
export const DELETE = (request: Request) => handlePublicMcp(request)
