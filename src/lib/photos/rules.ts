// The file rules and the words for photos on a visit (docs/DATA_MODEL.md, photo). Pure: the browser checks a file with these before it uploads,
// the server checks again with what the store reports, and the screens say the same sentences.

/** 10 MB each, as the design settled. */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024
/** What we keep: JPEG, PNG, HEIC (and its HEIF twin) and WebP. */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp"] as const
/** More than this on one visit is almost certainly a mistake. */
export const MAX_PHOTOS_PER_VISIT = 30
/** The same for a request (docs/plans/2026-12-08-requests-and-quotes-data-model.md, request_photo). */
export const MAX_PHOTOS_PER_REQUEST = 30
/** What one booking (or one request made by the booking form) may attach through its upload grant: the form takes up to 6, so 10 leaves room and stays far under the per-record caps. */
export const MAX_PHOTOS_BY_GRANT = 10
/** How long the upload grant a booking hands back keeps working: long enough to send the photos picked on the form, never a standing way in. */
export const PHOTO_GRANT_MINUTES = 30

export const PHOTO_ACCEPT = "image/jpeg,image/png,image/heic,image/heif,image/webp"

export const PHOTO_WORDS = {
  tooBig: "That photo is over 10 MB.",
  wrongType: "That file is not a photo we can keep. Use a JPEG, PNG, HEIC or WebP.",
  uploadFailed: "Upload failed. Try again.",
  notSetUp: "Photos are not set up yet.",
  tooMany: `A visit holds up to ${MAX_PHOTOS_PER_VISIT} photos.`,
  tooManyRequest: `A request holds up to ${MAX_PHOTOS_PER_REQUEST} photos.`,
  empty: "No photos yet.",
} as const

const BY_EXTENSION: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", heic: "image/heic", heif: "image/heif", webp: "image/webp" }

/** The type a file is, as its browser says it or, when the browser gives none (HEIC often has none), as its extension says. Empty when neither is a photo. */
export function photoTypeOf(file: { type: string; name: string }): string {
  const type = file.type.toLowerCase()
  if ((PHOTO_TYPES as readonly string[]).includes(type)) return type
  if (type && type !== "application/octet-stream") return type
  const ext = file.name.split(".").pop()?.toLowerCase() ?? ""
  return BY_EXTENSION[ext] ?? type
}

export const isPhotoType = (type: string) => (PHOTO_TYPES as readonly string[]).includes(type.toLowerCase())

/** The sentence a file earns before it is sent, or null when it may go. */
export function photoProblem(file: { type: string; name: string; size: number }): string | null {
  if (!isPhotoType(photoTypeOf(file))) return PHOTO_WORDS.wrongType
  if (file.size > MAX_PHOTO_BYTES) return PHOTO_WORDS.tooBig
  return null
}

/** "1 photo", "2 photos". */
export const photoCount = (n: number) => `${n} photo${n === 1 ? "" : "s"}`

/** The folder one visit's files live in, in the private store. A key outside it is never accepted for that visit. */
export const photoFolder = (visitId: string) => `photos/${visitId}/`

/** The folder one request's files live in, in the same private store. A key outside it is never accepted for that request. */
export const requestPhotoFolder = (requestId: string) => `request-photos/${requestId}/`

/** The folder one staff member's picture lives in, in the same private store (docs/DATA_MODEL.md, person.photo_key). A key outside it is never accepted for that person. */
export const personPhotoFolder = (personId: string) => `person-photos/${personId}/`

/** Where a person's picture is read from: the app's own route, which checks who asks. The key's tail makes a new picture a new address, so a replaced one is never shown from the browser's copy. Null with no picture. */
export const personPhotoUrl = (personId: string, photoKey: string | null | undefined): string | null =>
  photoKey ? `/api/people/${encodeURIComponent(personId)}/photo?v=${encodeURIComponent(photoKey.replace(/[^A-Za-z0-9]/g, "").slice(-12))}` : null

/** What an upload grant is for: one visit (a booked service) or one request. */
export interface GrantTarget { kind: "visit" | "request"; id: string }

/**
 * Where an upload grant points, read from the grant's own text (`<kind>.<id>.<expiry>.<signature>`), so the browser knows the folder to send to. This only reads: the server verifies the
 * signature and the expiry (`readPhotoGrant`) before it issues a token or writes a row. Null for anything not shaped like a grant.
 */
export function grantTarget(grant: string): GrantTarget | null {
  const parts = grant.split(".")
  if (parts.length < 4) return null
  const kind = parts[0]
  const id = parts.slice(1, -2).join(".")
  if ((kind !== "visit" && kind !== "request") || !id) return null
  return { kind, id }
}

/** The folder a grant's files go to. */
export const grantFolder = (t: GrantTarget) => (t.kind === "visit" ? photoFolder(t.id) : requestPhotoFolder(t.id))

/** A file name safe to put in a store path: letters, digits, dot, dash and underscore only, at most 60 characters. */
export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-.]+/, "").slice(-60)
  return cleaned || "photo"
}
