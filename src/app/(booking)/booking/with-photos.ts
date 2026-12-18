import type { PickedPhoto } from "@/components/blocks/PhotoPicker"
import type { BookResult } from "./_screens/booking-form-types"

/**
 * Books, then sends the photos picked on Details. Nothing leaves the browser before the booking is made, so a booking abandoned at any step (or refused) leaves no photo anywhere; once it
 * is made, the server's answer carries a short-lived upload grant for the one visit (or request) it made, and `send` puts each file in the private store under it and has it written. A photo
 * that does not make it never undoes the booking: the form is told how many were kept (0 when no grant came back: photos not set up, or a different email at an address on file).
 */
export async function withPhotos(
  photos: readonly PickedPhoto[] | undefined,
  book: (hasPhotos: boolean) => Promise<BookResult>,
  send: (files: readonly File[], grant: string) => Promise<number>,
): Promise<BookResult> {
  const files = (photos ?? []).flatMap((p) => (p.file ? [p.file] : []))
  const result = await book(files.length > 0)
  if (!result.ok || files.length === 0) return result
  const kept = result.photoGrant ? await send(files, result.photoGrant) : 0
  // the rest of the answer (the card, the visits) goes on to the form; the grant stays here
  const { photoGrant, ...rest } = result
  void photoGrant
  return { ...rest, photos: kept }
}
