import { personPhotoFor } from "@/api/v1/people/photo"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { readStoredFile } from "@/lib/photos/store"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "private, no-store" } })

/**
 * A staff member's picture, streamed from the private store to a signed-in member of the same team (an admin or a tech) and to no one else: a customer,
 * a link's visitor and a signed-out browser get the same plain 404 as a person with no picture. Never served from the store's own address. The address
 * carries the picture's own `?v=`, so a replaced picture is a new address and the browser may keep this one for a day.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await ctxFromSession().catch(() => null)
  const person = ctx ? await personPhotoFor(ctx, id) : null
  if (!person?.photoKey) return notFound()
  const file = await readStoredFile(person.photoKey, request.headers.get("if-none-match"))
  if (!file) return notFound()
  const headers = new Headers({ "x-content-type-options": "nosniff", "cache-control": "private, max-age=86400", "content-security-policy": "default-src 'none'; sandbox", etag: file.blob.etag })
  if (file.statusCode === 304) return new Response(null, { status: 304, headers })
  headers.set("content-type", file.blob.contentType)
  headers.set("content-disposition", "inline")
  return new Response(file.stream, { status: 200, headers })
}
