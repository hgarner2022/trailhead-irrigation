// @vitest-environment node
import { describe, expect, it } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { PASS_IMAGE_SHOWN } from "@/emails/purchase-confirmation"
import type { AdminData } from "@/lib/admin/types"
import { timingLine } from "@/lib/portal/preference-words"
import { PASS_IMAGE, passImageModel, renderPassImage, renderPassImageJpeg } from "./pass-image"

const pass = (snapshot as AdminData).passes.find((p) => p.status === "active" && p.visits.length >= 2)!

describe("the pass image", () => {
  it("reads its words from the pass the way the PassCard does", () => {
    const model = passImageModel(pass)
    expect(model.firstName).toBe(pass.firstName)
    expect(model.number).toBe(pass.number)
    expect(model.cells.map((c) => c.label)).toEqual(pass.visits.map((v) => (v.kind === "turn-on" ? "Turn-on" : v.kind === "blowout" ? "Blowout" : "Inspection")))
    expect(model.cells.every((c) => c.value.length > 0)).toBe(true)
  })

  it("says the same fact as the confirmation email's Your visits list for one pass: the card's month words are the list's Preference, on the same season dates", () => {
    const waiting = { ...pass, turnOnPreference: "recommended" as const, blowoutPreference: "later" as const, visits: pass.visits.map((v) => ({ ...v, scheduledAt: undefined, completedAt: undefined })) } as typeof pass
    const cells = passImageModel(waiting).cells
    for (const [label, kind, preference] of [["Turn-on", "turn-on", "recommended"], ["Blowout", "blowout", "later"]] as const) {
      const cell = cells.find((c) => c.label === label)!
      // the email line is "Our recommended, early May"; the card says "Early May"
      expect(timingLine(kind, preference, waiting.timing).toLowerCase().endsWith(`, ${cell.value.toLowerCase()}`)).toBe(true)
    }
  })

  it("renders a 1280 by 800 PNG", async () => {
    const response = await renderPassImage(passImageModel(pass))
    expect(response.headers.get("content-type")).toBe("image/png")
    const png = Buffer.from(await response.arrayBuffer())
    expect(png.subarray(1, 4).toString()).toBe("PNG")
    expect(png.readUInt32BE(16)).toBe(PASS_IMAGE.width)
    expect(png.readUInt32BE(20)).toBe(PASS_IMAGE.height)
    expect(png.length).toBeGreaterThan(20_000)
    const { mkdirSync, writeFileSync } = await import("node:fs")
    mkdirSync(".local-data/wiring/messages", { recursive: true })
    writeFileSync(".local-data/wiring/messages/pass-image.png", png)
  }, 30_000)

  it("goes into the email as a JPEG of the same size and a fraction of the weight, never scaled up at the width the email shows it", async () => {
    const response = await renderPassImageJpeg(passImageModel(pass))
    expect(response.headers.get("content-type")).toBe("image/jpeg")
    const jpeg = Buffer.from(await response.arrayBuffer())
    expect(jpeg.subarray(0, 2).toString("hex")).toBe("ffd8")
    const meta = await (await import("sharp")).default(jpeg).metadata()
    expect([meta.width, meta.height]).toEqual([PASS_IMAGE.width, PASS_IMAGE.height])
    expect(PASS_IMAGE.width).toBeGreaterThanOrEqual(PASS_IMAGE_SHOWN.width * 2.5)
    expect(PASS_IMAGE_SHOWN.width / PASS_IMAGE_SHOWN.height).toBe(PASS_IMAGE.width / PASS_IMAGE.height)
    expect(jpeg.length).toBeLessThan(400_000)
  }, 30_000)
})
