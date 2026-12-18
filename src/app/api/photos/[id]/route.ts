import { findReadablePhoto } from "@/api/v1/photos/authorize"
import { findReadableRequestPhoto } from "@/api/v1/photos/request-photos"
import { findReportPhoto } from "@/lib/checklist/server/report"
import { readStoredFile } from "@/lib/photos/store"
import { photoContexts } from "../contexts"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "private, no-store" } })

/**
 * One photo's file, streamed from the private store after the photo rules say this caller may read it (`findReadablePhoto`: the organization's
 * staff, a tech for a visit they had, the visit's customer for their own photo or a staff photo marked shown once the visit is Done; a text's
 * link `?t=` opens only its own visit; a report link `?invoice=` or `?payment=` with `k=` opens only a photo that invoice's or payment's "What we did" shows). Nothing is ever served from the store's own address, the store is not listed, and a refusal is the same
 * plain 404 as a photo that does not exist. Never cached by a shared cache: `private, no-cache` lets the browser keep it and ask again.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { db } = await import("@/db")
  const query = new URL(request.url).searchParams
  const token = query.get("t")
  const invoiceId = query.get("invoice")
  const paymentId = query.get("payment")
  // a "What we did" photo on the pay page or in an invoice or receipt email: bound by its signature to that invoice or payment, and only while its report shows it
  const reportSource = invoiceId ? { invoiceId } : paymentId ? { paymentId } : null
  // a request's photo (`rphoto_`): staff who may read requests, signed in; a text's link never opens one
  const photo = reportSource
    ? await findReportPhoto(db(), id, reportSource, query.get("k"))
    : id.startsWith("rphoto_")
      ? await findReadableRequestPhoto(db(), id, () => photoContexts(id, null))
      : await findReadablePhoto(db(), id, (visitId) => photoContexts(visitId, token))
  if (!photo) return notFound()
  const file = await readStoredFile(photo.blobKey, request.headers.get("if-none-match"))
  if (!file) return notFound()
  const headers = new Headers({ "x-content-type-options": "nosniff", "cache-control": "private, no-cache", "content-security-policy": "default-src 'none'; sandbox" })
  if (file.statusCode === 304) {
    headers.set("etag", file.blob.etag)
    return new Response(null, { status: 304, headers })
  }
  headers.set("content-type", photo.contentType)
  headers.set("etag", file.blob.etag)
  headers.set("content-disposition", "inline")
  return new Response(file.stream, { status: 200, headers })
}
