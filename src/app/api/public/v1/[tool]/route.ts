import { handlePublicCall } from "@/api/public/serve"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ tool: string }> }
const run = async (request: Request, { params }: Context) => handlePublicCall(request, (await params).tool)

export const GET = run
export const POST = run
