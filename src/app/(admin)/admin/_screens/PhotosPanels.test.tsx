import { beforeAll, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { UndoToastProvider } from "@/components/blocks/UndoToast"
import type { AdminData } from "@/lib/admin/types"
import type { PhotoItem } from "@/lib/photos/types"
import type { PhotoActions } from "./action-types"
import type { JobActions } from "./job-actions-types"
import { JobScreen } from "./JobScreen"
import { withReturnVisit } from "./job-page-fixture"
import { jobsData, JOBS_TODAY } from "./jobs-fixture"
import { VisitsScreen } from "./list-fixture"
import type { VisitActions } from "./visit-actions-types"
import { VISITS_TODAY, visitsData } from "./visits-fixture"

// The Photos block in the visit panel and the job panel: the visit's photos under its facts and before Notes and history, Add photo behind the
// panel's `photos.add`, the box behind `photos.show`, a tech with no box, the job panel's groups by visit, and "2 photos added" in the Done step's second beat.

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

const photo = (n: number, visitId: string, over: Partial<PhotoItem> = {}): PhotoItem => ({
  id: `photo_${n}`, visitId, jobId: "job-e", customerId: "c-joe", url: `/api/photos/photo_${n}`, contentType: "image/jpeg", bytes: 1000,
  addedBy: "ryan@example.com", addedByName: "Ryan Garner", byCustomer: false, shownToCustomer: false, canRemove: true, createdAt: "2026-11-09T17:00:00Z", ...over,
})
const dataWith = (base: AdminData, photos: PhotoItem[] | undefined, configured?: boolean): AdminData => ({ ...base, ...(photos ? { photos } : {}), ...(configured === undefined ? {} : { photosConfigured: configured }) })

const ok = { ok: true as const, data: undefined }
const photoActions = (over: Partial<PhotoActions> = {}): PhotoActions => ({
  add: vi.fn().mockResolvedValue({ ok: true, data: photo(90, "office-paid") }),
  show: vi.fn().mockResolvedValue({ ok: true, data: photo(1, "office-paid", { shownToCustomer: true }) }),
  remove: vi.fn().mockResolvedValue(ok),
  ...over,
})
const visitActions = (photos?: PhotoActions): VisitActions =>
  ({ move: vi.fn(), confirmDay: vi.fn(), putBack: vi.fn(), markDone: vi.fn(), undoDone: vi.fn(), chargeCard: vi.fn(), recordPayment: vi.fn(), refundPayment: vi.fn(), sendBill: vi.fn(), remindBill: vi.fn(), markNotDone: vi.fn(), edit: vi.fn(), addNote: vi.fn(), cancel: vi.fn(), updateProperty: vi.fn(), sendText: vi.fn(), sendOnTheWay: vi.fn(), resendConfirmation: vi.fn(), sendCardUpdateLink: vi.fn(), createVisit: vi.fn(), sellPass: vi.fn(), ...(photos ? { photos } : {}) }) as unknown as VisitActions

const renderVisit = (data: AdminData, visitId: string, actions?: VisitActions, readOnly = false) =>
  render(
    <UndoToastProvider>
      <VisitsScreen data={data} today={VISITS_TODAY} defaultVisitId={visitId} readOnly={readOnly} actions={actions} />
    </UndoToastProvider>,
  )
const panel = () => within(screen.getByRole("dialog"))

describe("the visit panel's Photos", () => {
  it("shows the visit's photos under its facts and before Notes and history, and only that visit's", () => {
    renderVisit(dataWith(visitsData, [photo(1, "office-paid"), photo(2, "office-paid"), photo(3, "office-owed")]), "office-paid", visitActions(photoActions()))
    const headings = panel().getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
    expect(headings.indexOf("Photos")).toBeGreaterThan(headings.indexOf("At the property"))
    expect(headings.indexOf("Photos")).toBeLessThan(headings.indexOf("Notes and history") === -1 ? 99 : headings.indexOf("Notes and history"))
    expect(document.querySelectorAll('[data-slot="photo"]')).toHaveLength(2)
  })

  it("has no Photos section when the data carries none (the catalog's fixtures)", () => {
    renderVisit(dataWith(visitsData, undefined), "office-paid", visitActions())
    expect(panel().queryByRole("heading", { name: "Photos" })).toBeNull()
  })

  it("says photos are not set up while the store has no token, and offers no Add", () => {
    renderVisit(dataWith(visitsData, [], false), "office-paid", visitActions(photoActions()))
    expect(panel().getByText("Photos are not set up yet.")).toBeInTheDocument()
    expect(panel().queryByRole("button", { name: "Add photo" })).toBeNull()
  })

  it("turns Show to customer on through the panel's action", async () => {
    const photos = photoActions()
    renderVisit(dataWith(visitsData, [photo(1, "office-paid")]), "office-paid", visitActions(photos))
    await userEvent.click(panel().getByRole("checkbox", { name: "Show to customer" }))
    await waitFor(() => expect(photos.show).toHaveBeenCalledWith("photo_1", true))
  })

  it("adds a file through the panel: the upload first, then photos.add with the key the store answered", async () => {
    const photos = photoActions()
    const upload = await import("@/lib/photos/upload")
    const sent = vi.spyOn(upload, "addPhotoFlow").mockImplementation(async (_file, opts) => {
      const out = await opts.confirm(opts.visitId, `photos/${opts.visitId}/pic-1.jpg`)
      return out
    })
    renderVisit(dataWith(visitsData, []), "office-paid", visitActions(photos))
    fireEvent.change(panel().getByLabelText("Pick photos"), { target: { files: [new File(["x"], "pic.jpg", { type: "image/jpeg" })] } })
    await waitFor(() => expect(photos.add).toHaveBeenCalledWith("office-paid", "photos/office-paid/pic-1.jpg"))
    expect(sent).toHaveBeenCalled()
    await waitFor(() => expect(document.querySelectorAll('[data-slot="photo"]')).toHaveLength(1))
    sent.mockRestore()
  })

  it("lets a tech see the photos and add one, with no Show to customer box", () => {
    renderVisit(dataWith(visitsData, [photo(1, "office-paid")]), "office-paid", visitActions(photoActions()), true)
    expect(document.querySelectorAll('[data-slot="photo"]')).toHaveLength(1)
    expect(panel().queryByRole("checkbox")).toBeNull()
    expect(panel().getByRole("button", { name: "Add photo" })).toBeInTheDocument()
  })

  it("reads \"2 photos added\" in the Done step's second beat when staff added two, and nothing when none", async () => {
    const { unmount } = renderVisit(dataWith(visitsData, [photo(1, "office-owed"), photo(2, "office-owed"), photo(3, "office-owed", { addedBy: "customer", byCustomer: true })]), "office-owed", visitActions(photoActions()))
    await userEvent.click(panel().getByRole("button", { name: /^Collect/ }))
    expect(await screen.findByText("2 photos added")).toBeInTheDocument()
    unmount()
    renderVisit(dataWith(visitsData, []), "office-owed", visitActions(photoActions()))
    await userEvent.click(panel().getByRole("button", { name: /^Collect/ }))
    await screen.findByRole("heading", { name: "How is this paid?" })
    expect(document.querySelector('[data-slot="photos-added"]')).toBeNull()
  })
})

describe("the job page's Photos", () => {
  const jobPage = () => within(document.querySelector('[data-slot="record-page"]') as HTMLElement)
  const jobActions = (photos?: PhotoActions): JobActions => ({ addLine: vi.fn(), updateLine: vi.fn(), cancelLine: vi.fn(), recordPayment: vi.fn(), addVisit: vi.fn(), cancelJob: vi.fn(), addNote: vi.fn(), ...(photos ? { photos } : {}) }) as unknown as JobActions
  const visitPhotoActions = (): VisitActions => ({ photos: photoActions() }) as unknown as VisitActions
  const view = (data: AdminData, actions?: JobActions, readOnly = false, visitActions?: VisitActions) =>
    render(
      <UndoToastProvider>
        <JobScreen data={data} today={JOBS_TODAY} jobId="job-e" readOnly={readOnly} actions={actions} visitActions={visitActions} />
      </UndoToastProvider>,
    )

  it("a one-visit job groups its photos From the customer and Ours, and Ours has Add photo", () => {
    view(dataWith(jobsData, [photo(1, "office-paid", { addedBy: "customer", byCustomer: true, canRemove: false }), photo(2, "office-paid")]), jobActions(photoActions()))
    const section = jobPage().getByRole("heading", { name: "Photos" }).closest("section")!
    expect(within(section).getByRole("heading", { name: "From Joe" })).toBeInTheDocument()
    expect(within(section).getByRole("heading", { name: "Ours" })).toBeInTheDocument()
    expect(section.querySelectorAll('[data-slot="photo"]')).toHaveLength(2)
    expect(within(section).getByRole("button", { name: "Add photo" })).toBeInTheDocument()
  })

  it("shows the photos of the request the job came from with the customer's, Added when booked, with no Show to customer box and no Remove", () => {
    const fromRequest = photo(7, "office-paid", { id: "rphoto_7", addedBy: "customer", addedByName: null, byCustomer: true, canRemove: false, fromRequest: true, addedAtBooking: true })
    view(dataWith(jobsData, [fromRequest, photo(2, "office-paid")]), jobActions(photoActions()))
    const section = jobPage().getByRole("heading", { name: "Photos" }).closest("section")!
    const theirs = within(section).getByRole("heading", { name: "From Joe" }).parentElement!
    expect(within(theirs).getByRole("img", { name: /Joe · Added when booked/ })).toBeInTheDocument()
    expect(within(theirs).queryByText("Show to customer")).toBeNull()
    expect(within(theirs).queryByRole("button", { name: "Remove" })).toBeNull()
  })

  it("a job with several visits has no Photos card: each visit's photos are in its own row, with Add photo there", async () => {
    view(withReturnVisit(dataWith(jobsData, [photo(1, "office-paid"), photo(2, "office-paid")]), "job-e"), jobActions(photoActions()), false, visitPhotoActions())
    expect(document.getElementById("photos-h")).toBeNull()
    const shut = document.querySelector<HTMLElement>('[data-slot="trip-row"][data-open="false"] > button')!
    await userEvent.click(shut)
    const open = document.querySelector<HTMLElement>('[data-slot="trip-row"][data-open="true"]')!
    expect(open.querySelectorAll('[data-slot="photo"]')).toHaveLength(2)
    expect(within(open).getByRole("button", { name: "Add photo" })).toBeInTheDocument()
  })

  it("a one-visit job with no photos still has Ours with Add photo; with several visits and none there is no Photos section; the catalog's fixtures have none", () => {
    const { unmount } = view(dataWith(jobsData, []), jobActions(photoActions()))
    const section = jobPage().getByRole("heading", { name: "Photos" }).closest("section")!
    expect(within(section).getByRole("heading", { name: "Ours" })).toBeInTheDocument()
    expect(within(section).getByRole("button", { name: "Add photo" })).toBeInTheDocument()
    unmount()
    const two = view(withReturnVisit(dataWith(jobsData, []), "job-e"), jobActions(photoActions()))
    expect(document.getElementById("photos-h")).toBeNull()
    two.unmount()
    view(dataWith(jobsData, undefined), jobActions(photoActions()))
    expect(jobPage().queryByRole("heading", { name: "Photos" })).toBeNull()
  })

  it("says Photos are not set up yet when the store has no token", () => {
    view(dataWith(jobsData, [], false), jobActions(photoActions()))
    expect(jobPage().getByText("Photos are not set up yet.")).toBeInTheDocument()
  })

  it("lets a manager turn a photo on for the customer and a tech only look", async () => {
    const photos = photoActions()
    const { unmount } = view(dataWith(jobsData, [photo(1, "office-paid")]), jobActions(photos))
    await userEvent.click(jobPage().getByRole("checkbox", { name: "Show to customer" }))
    await waitFor(() => expect(photos.show).toHaveBeenCalledWith("photo_1", true))
    unmount()
    view(dataWith(jobsData, [photo(1, "office-paid")]), jobActions(photos), true)
    expect(jobPage().queryByRole("checkbox")).toBeNull()
  })
})
