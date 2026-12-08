"use client"

import { useEffect, useState, type ReactNode } from "react"

// STORY CHROME, not app UI (Hannah, Dec 2 2026: she opened "My day for a tech" in a wide window and read the office desktop with a stretched phone screen in it). The field app is a phone app, so in a window wider than a phone every
// field story shows it inside a centred phone-width frame with a label above it. The frame is a real iframe 430 px wide: the app inside reads a phone-sized viewport, so it is the phone layout (the bottom tab bar, never the office's
// rail) and every phone breakpoint behaves as it does on a phone. A window of 600 px or less (a phone, the Storybook phone and tablet-less viewports, the test browser) shows the story as it was.

export const FRAME_WIDTH = 430
export const WIDE_FROM = 600
export const FRAME_PARAM = "fieldframe"

/** The stories of the team phone app: everything under Tech view except the blocks (a block is shown on its own) */
export const isFieldStory = (title: string | undefined): boolean => Boolean(title?.startsWith("Admin/Tech view/")) && !title!.includes("/Blocks/")

/** Who the frame says is holding the phone */
export const frameLabel = (role: unknown): string => `Team phone app: ${role === "admin" ? "Ryan, admin" : "Aaron, tech"}`

export const frameWanted = (o: { title: string | undefined; width: number; pathname: string; search: string; mode?: unknown }): boolean =>
  isFieldStory(o.title) && o.mode !== false && o.width > WIDE_FROM && o.pathname.endsWith("iframe.html") && !new URLSearchParams(o.search).has(FRAME_PARAM)

export const frameSrc = (id: string, pathname: string): string => `${pathname}?id=${encodeURIComponent(id)}&viewMode=story&${FRAME_PARAM}=1`

export function FieldFrameGate({ title, id, role, mode, children }: { title: string; id: string; role?: unknown; mode?: unknown; children: ReactNode }) {
  const [width, setWidth] = useState(() => (typeof window === "undefined" ? 0 : window.innerWidth))
  useEffect(() => {
    const on = () => setWidth(window.innerWidth)
    window.addEventListener("resize", on)
    return () => window.removeEventListener("resize", on)
  }, [])
  const framed = typeof window !== "undefined" && frameWanted({ title, width, pathname: window.location.pathname, search: window.location.search, mode })
  if (!framed) return <>{children}</>
  return (
    <div data-story-chrome="field-frame" className="flex min-h-screen flex-col items-center bg-stone px-4 pt-4 pb-6">
      <p className="mb-2.5 type-admin-meta font-semibold text-muted-foreground">{frameLabel(role)}</p>
      <iframe
        title={frameLabel(role)}
        data-field-frame
        src={frameSrc(id, window.location.pathname)}
        style={{ width: FRAME_WIDTH, height: "calc(100vh - 72px)" }}
        className="min-h-160 max-w-full rounded-[28px] border border-border bg-cream shadow-lg"
      />
    </div>
  )
}
