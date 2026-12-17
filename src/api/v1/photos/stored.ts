import "server-only"
import { isPhotoType, MAX_PHOTO_BYTES, PHOTO_WORDS } from "@/lib/photos/rules"
import { removeStoredFile, storedFile, type StoredFile } from "@/lib/photos/store"
import { ApiError } from "../../core/errors"

/**
 * What the store really holds under a key the browser named, or a refusal: nothing there ("Upload failed. Try again."), over 10 MB, or not a JPEG, PNG, HEIC or WebP. The size and type the
 * store reports are the truth, never what the browser claimed, and a refused file is removed so nothing unchecked stays in the store. Shared by `photos.add` and the request and booking photos.
 */
export async function checkedStoredPhoto(blobKey: string): Promise<StoredFile> {
  const file = await storedFile(blobKey)
  if (!file) throw new ApiError("unprocessable", PHOTO_WORDS.uploadFailed)
  if (file.size > MAX_PHOTO_BYTES) {
    await removeStoredFile(blobKey)
    throw new ApiError("invalid", PHOTO_WORDS.tooBig, [{ path: "blobKey", message: "too-big" }])
  }
  if (!isPhotoType(file.contentType)) {
    await removeStoredFile(blobKey)
    throw new ApiError("invalid", PHOTO_WORDS.wrongType, [{ path: "blobKey", message: "wrong-type" }])
  }
  return file
}
