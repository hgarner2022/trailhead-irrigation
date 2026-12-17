import { describe, expect, it, vi } from "vitest"
import { sendBookingPhotos } from "@/lib/photos/upload"
import { withPhotos } from "./with-photos"

vi.mock("@vercel/blob/client", () => ({ upload: vi.fn() }))

const file = (name: string, type = "image/jpeg", size = 1000) => new File([new Uint8Array(size)], name, { type })
const picked = (f: File) => ({ name: f.name, src: "blob:x", file: f })

describe("the booking form's photos", () => {
  it("sends nothing when the booking is refused or abandoned: the photos never leave the browser", async () => {
    const send = vi.fn(async () => 2)
    const book = vi.fn(async () => ({ ok: false as const, message: "That day is not one of the days on offer; pick another." }))
    expect(await withPhotos([picked(file("a.jpg")), picked(file("b.jpg"))], book, send)).toEqual({ ok: false, message: "That day is not one of the days on offer; pick another." })
    expect(book).toHaveBeenCalledWith(true)
    expect(send).not.toHaveBeenCalled()
  })

  it("asks for no grant without photos, and sends the files under the grant once the booking is made", async () => {
    const send = vi.fn(async (files: readonly File[]) => files.length)
    const noPhotos = vi.fn(async () => ({ ok: true as const }))
    expect(await withPhotos([], noPhotos, send)).toEqual({ ok: true })
    expect(noPhotos).toHaveBeenCalledWith(false)
    // a sample photo (no file) is never sent
    const made = await withPhotos([picked(file("a.jpg")), { name: "sample", src: "data:x" }], async () => ({ ok: true, photoGrant: "visit.v1.1.sig" }), send)
    expect(made).toEqual({ ok: true, photos: 1 })
    expect(send).toHaveBeenCalledWith([expect.any(File)], "visit.v1.1.sig")
  })

  it("keeps the booking and says no photo was kept when no grant came back", async () => {
    const send = vi.fn(async () => 1)
    expect(await withPhotos([picked(file("a.jpg"))], async () => ({ ok: true }), send)).toEqual({ ok: true, photos: 0 })
    expect(send).not.toHaveBeenCalled()
  })

  it("counts only the files that reach the store and are written, skipping one that is not a photo or too big", async () => {
    const sent: string[] = []
    const store = vi.fn(async (f: File, grant: string) => {
      if (f.name === "lost.jpg") throw new Error("network")
      sent.push(`${grant}:${f.name}`)
      return `photos/v1/${f.name}`
    })
    const confirm = vi.fn(async (_grant: string, key: string) => ({ ok: !key.endsWith("refused.jpg") }))
    const files = [file("a.jpg"), file("doc.pdf", "application/pdf"), file("huge.jpg", "image/jpeg", 11 * 1024 * 1024), file("lost.jpg"), file("refused.jpg")]
    expect(await sendBookingPhotos(files, "visit.v1.1.sig", confirm, store)).toBe(1)
    expect(sent).toEqual(["visit.v1.1.sig:a.jpg", "visit.v1.1.sig:refused.jpg"])
    expect(confirm).toHaveBeenCalledTimes(2)
  })
})
