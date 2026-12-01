"use client"

import { useRef } from "react"
import type { PhotoItem } from "@/lib/photos/types"
import type { AddPhotoResult } from "@/lib/photos/upload"
import { signalWords, type OutboxEntry } from "./field-outbox"
import { useFieldOutbox, type SendAnswer } from "./use-field-outbox"

// The three writes that wait for signal, as the visit screen calls them (Dec 1 2026, parity matrix O1): a note, a photo and Mark done. Each is queued and the outbox sends it at once when there is signal, so the screen's
// own handlers do not change: the person sees the note, the photo and the Complete state straight away, and the banner says what has not reached the office. `needSignal` is for the writes that cannot wait (a card, Book, Quote,
// a text to a customer): offline they answer the app's words, "No signal.", and do nothing.

export interface FieldWrites {
  /** how the real calls are made; each answers the API's words on a refusal */
  run: (entry: OutboxEntry, file?: File) => Promise<SendAnswer>
  offline?: boolean
}

const local = (file: File, visitId: string): PhotoItem => ({ id: `waiting-${visitId}-${file.name}`, visitId, jobId: "", customerId: "", url: typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : "", contentType: file.type, bytes: file.size, addedBy: "", addedByName: null, byCustomer: false, shownToCustomer: false, canRemove: true, createdAt: new Date().toISOString() })

export function useFieldWrites({ run, offline }: FieldWrites) {
  const files = useRef(new Map<string, File>())
  const outbox = useFieldOutbox({ offline, send: (e) => run(e, e.kind === "photo" ? files.current.get(`${e.visitId}:${e.payload}`) : undefined) })
  const online = outbox.state.online
  return {
    ...outbox,
    online,
    note: async (visitId: string, text: string) => (outbox.enqueue("note", visitId, text), { ok: true as const }),
    markDone: (visitId: string) => outbox.enqueue("mark-done", visitId),
    /** with signal the photo goes straight to the store (`direct`); without it, it waits on the phone and shows at once */
    photo: async (visitId: string, file: File, direct?: (file: File) => Promise<AddPhotoResult>): Promise<AddPhotoResult> => {
      if (online && direct) return direct(file)
      files.current.set(`${visitId}:${file.name}`, file)
      outbox.enqueue("photo", visitId, file.name)
      return { ok: true, photo: local(file, visitId) }
    },
    /** the words a write that needs signal answers while there is none, else null */
    needSignal: () => signalWords(online),
  }
}
