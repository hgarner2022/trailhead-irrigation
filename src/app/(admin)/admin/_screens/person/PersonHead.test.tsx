import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { ToastProvider } from "@/components/blocks/Toast"
import { PersonHead } from "./PersonHead"

const show = (props: Partial<React.ComponentProps<typeof PersonHead>> = {}) =>
  render(
    <ToastProvider>
      <PersonHead personId="p1" name="Ryan Garner" line="Admin, takes visits" {...props} />
    </ToastProvider>,
  )
const jpeg = () => new File(["x"], "me.jpg", { type: "image/jpeg" })

describe("PersonHead", () => {
  it("shows the name and the role line, and no photo button without actions", () => {
    show()
    expect(screen.getByText("Ryan Garner")).toBeInTheDocument()
    expect(screen.getByText("Admin, takes visits")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
  it("Add photo sends the picked file to the store, then keeps its key for this person", async () => {
    const set = vi.fn(async () => ({ ok: true as const, data: undefined }))
    const send = vi.fn(async () => "person-photos/p1/me-abc.jpg")
    show({ actions: { set, remove: vi.fn(), send } })
    expect(screen.getByRole("button", { name: "Add photo" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument()
    await userEvent.upload(screen.getByLabelText("Photo of Ryan Garner"), jpeg())
    expect(send).toHaveBeenCalledWith(expect.any(File), "p1")
    expect(set).toHaveBeenCalledWith("p1", "person-photos/p1/me-abc.jpg")
    expect(await screen.findByText("Photo added")).toBeInTheDocument()
  })
  it("a file that is not a photo is refused before anything is sent, in the photo rules' words", async () => {
    const send = vi.fn()
    show({ actions: { set: vi.fn(), remove: vi.fn(), send } })
    await userEvent.upload(screen.getByLabelText("Photo of Ryan Garner"), new File(["x"], "cv.pdf", { type: "application/pdf" }), { applyAccept: false })
    expect(send).not.toHaveBeenCalled()
    expect(await screen.findByText("That file is not a photo we can keep. Use a JPEG, PNG, HEIC or WebP.")).toBeInTheDocument()
  })
  it("with a photo: Replace and Remove; Remove calls the action, and a refusal is said in the API's words", async () => {
    const remove = vi.fn(async () => ({ ok: false as const, message: "Person not found" }))
    show({ photo: "/api/people/p1/photo?v=1", actions: { set: vi.fn(), remove } })
    expect(screen.getByRole("button", { name: "Replace" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Remove" }))
    expect(remove).toHaveBeenCalledWith("p1")
    expect(await screen.findByText("Person not found")).toBeInTheDocument()
  })
})
