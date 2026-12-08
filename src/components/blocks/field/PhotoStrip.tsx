"use client"

import { useRef } from "react"
import { Camera } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// Photos as a strip (the research: ServiceTitan bulk-captures; our Photos block keeps the upload rules): 88 px thumbnails that scroll sideways and one 88 px Add photo tile first, which opens the camera.
// Pure props: the screen passes the photos and handles the file. `error` is the upload's own words.

export interface StripPhoto {
  id: string
  url: string
  alt: string
}

export interface PhotoStripProps {
  photos: StripPhoto[]
  onAdd?: (file: File) => void
  uploading?: boolean
  error?: string
  className?: string
}

export function PhotoStrip({ photos, onAdd, uploading, error, className }: PhotoStripProps) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div data-slot="field-photos" className={cn("flex flex-col gap-2", className)}>
      <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
        <li className="shrink-0">
          <button type="button" onClick={() => input.current?.click()} disabled={uploading} className={cn("flex size-22 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-navy type-admin-meta font-semibold text-navy hover:bg-stone disabled:opacity-60", FIELD_FOCUS)}>
            <Camera className="size-6" aria-hidden />
            {uploading ? "Uploading" : "Add photo"}
          </button>
          <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => (e.target.files?.[0] && onAdd?.(e.target.files[0]), (e.target.value = ""))} />
        </li>
        {photos.map((p) => (
          <li key={p.id} className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- a user's own upload from the private store */}
            <img src={p.url} alt={p.alt} className="size-22 rounded-lg border border-border object-cover" />
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="type-admin-meta font-semibold text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
