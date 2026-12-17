"use client"

import { Photos, type PhotoAnswer } from "@/components/blocks/Photos"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import type { AdminData, Visit } from "@/lib/admin/types"
import { PHOTO_WORDS } from "@/lib/photos/rules"
import { addPhotoFlow, type AddPhotoResult } from "@/lib/photos/upload"
import type { PhotoActions } from "./action-types"
import { dayLabel, dayOfVisit, kindLabel } from "./visit-panel-model"

// The Photos block as the visit panel and the job panel use it: the photos of one visit from `AdminData.photos`, and the panel's `photos` actions
// behind Add photo, "Show to customer" and Remove. Nothing when the data carries no photos (the catalog's fixtures), since there is nowhere to put
// one. A tech sees the photos of the visits they had and has no "Show to customer" box. The file goes from the browser straight to the private
// store; `add` only tells the API which file arrived.

const answer = async (call: Promise<{ ok: true } | { ok: false; message: string }>): Promise<PhotoAnswer> => {
  const out = await call
  return out.ok ? { ok: true } : out
}

interface Common {
  data: AdminData
  readOnly: boolean
  actions?: PhotoActions
}

/** Add photo for one visit: the file goes from the browser to the store (`addPhotoFlow`), then `add` tells the API which file arrived. */
const adderFor = (actions: PhotoActions | undefined, visitId: string) =>
  actions
    ? (file: File) =>
        addPhotoFlow(file, {
          visitId,
          confirm: async (v, key): Promise<AddPhotoResult> => {
            const out = await actions.add(v, key)
            return out.ok ? { ok: true, photo: out.data } : { ok: false, message: out.message || PHOTO_WORDS.uploadFailed }
          },
        })
    : undefined

/** One visit's photos, in the visit panel (under the facts, before Notes and history). */
export function VisitPhotos({ data, visitId, visitDone, readOnly, actions }: Common & { visitId: string; visitDone: boolean }) {
  if (!data.photos) return null
  const photos = data.photos.filter((p) => p.visitId === visitId)
  return (
    <Photos
      key={visitId}
      photos={photos}
      configured={data.photosConfigured !== false}
      visitDone={visitDone}
      canShow={!readOnly}
      onAdd={adderFor(actions, visitId)}
      onShow={actions ? (id, shown) => answer(actions.show(id, shown)) : undefined}
      onRemove={actions ? (id) => answer(actions.remove(id)) : undefined}
    />
  )
}

/** The photos of the request a job came from, for a job with no visit yet (a job made from an approved quote): they have no visit to sit on, so they are read by the job's id. */
const requestOnly = (data: Pick<AdminData, "photos">, jobId: string | undefined) => (jobId ? (data.photos ?? []).filter((p) => p.fromRequest && p.jobId === jobId) : [])

/** Whether the job page's Photos card is drawn: a one-visit job always has one (the crew adds to it, or it says photos are not set up), a job with several only when something was added. */
export function showJobPhotos(data: Pick<AdminData, "photos">, visits: readonly Visit[], canceled: boolean, jobId?: string): boolean {
  if (!data.photos) return false
  if (visits.length === 0) return requestOnly(data, jobId).length > 0
  const has = data.photos.some((p) => visits.some((v) => v.id === p.visitId))
  return visits.length === 1 ? has || !canceled : has
}

/**
 * The job page's Photos card for a one-visit job, grouped as the prototype groups it: "From <customer>" (what they sent when they booked or from a text's
 * link; staff can neither hide nor remove those) and "Ours" (the crew's, each with its Show to customer box and the only Add photo). A canceled job has no
 * "Ours" and a group with nothing in it is left out except Ours. Adding is the visit's own `photos.add`.
 */
function OneVisitPhotos({ data, visit, first, canceled, readOnly, actions }: Common & { visit: Visit; first: string; canceled: boolean }) {
  const photos = data.photos!.filter((p) => p.visitId === visit.id)
  // the customer's own, and what they sent with the request this job came from (read through the request)
  const theirs = photos.filter((p) => p.byCustomer || p.fromRequest)
  const ours = photos.filter((p) => !p.byCustomer && !p.fromRequest)
  const configured = data.photosConfigured !== false
  return (
    <div className="flex flex-col gap-5" data-slot="job-photos">
      {theirs.length > 0 && (
        <div className="flex flex-col gap-2">
          <SectionHeading id="photos-theirs-h">{`From ${first}`}</SectionHeading>
          <Photos bare heading={`From ${first}`} customerName={first} photos={theirs} audience="staff" configured={configured} canShow={false} className="[&_ul]:mt-0" />
        </div>
      )}
      {!canceled && (
        <div className="flex flex-col gap-2">
          <SectionHeading id="photos-ours-h">Ours</SectionHeading>
          <Photos
            bare
            heading="Ours"
            photos={ours}
            audience="staff"
            configured={configured}
            visitDone={visit.status === "completed"}
            canShow={!readOnly}
            camera
            onAdd={adderFor(actions, visit.id)}
            onShow={actions ? (id, shown) => answer(actions.show(id, shown)) : undefined}
            onRemove={actions ? (id) => answer(actions.remove(id)) : undefined}
            className="[&_ul]:mt-0"
          />
        </div>
      )}
    </div>
  )
}

/** Every visit's photos on the job (the job page): a one-visit job is grouped From the customer and Ours, with Add photo; a job with several has one group per visit that has any, and adding is on each visit's own panel. */
export function JobPhotos({ data, visits, jobId, readOnly, actions, headless, first = "Customer", canceled = false }: Common & { visits: Visit[]; /** the job's id: a job with no visit yet still shows what came with its request */ jobId?: string; /** inside a card with its own title */ headless?: boolean; /** the customer's first name, for "From Andrea" */ first?: string; canceled?: boolean }) {
  if (!showJobPhotos(data, visits, canceled, jobId)) return null
  if (visits.length === 0)
    return (
      <div className="flex flex-col gap-2" data-slot="job-photos">
        <SectionHeading id="photos-theirs-h">{`From ${first}`}</SectionHeading>
        <Photos bare heading={`From ${first}`} customerName={first} photos={requestOnly(data, jobId)} audience="staff" configured={data.photosConfigured !== false} canShow={false} className="[&_ul]:mt-0" />
      </div>
    )
  if (visits.length === 1) return <OneVisitPhotos data={data} visit={visits[0]!} first={first} canceled={canceled} readOnly={readOnly} actions={actions} />
  return (
    <section aria-labelledby={headless ? undefined : "job-photos"} data-slot="job-photos">
      {!headless && <SectionHeading id="job-photos">Photos</SectionHeading>}
      {visits.map((v) => {
        const photos = data.photos!.filter((p) => p.visitId === v.id)
        if (photos.length === 0) return null
        const d = dayOfVisit(v)
        const label = `${kindLabel(v)}${d ? `, ${dayLabel(d)}` : ""}`
        return (
          <div key={v.id} className="mt-3">
            <p className="type-admin-label">{label}</p>
            <Photos
              bare
              heading={label}
              photos={photos}
              configured={data.photosConfigured !== false}
              visitDone={v.status === "completed"}
              canShow={!readOnly}
              onShow={actions ? (id, shown) => answer(actions.show(id, shown)) : undefined}
              onRemove={actions ? (id) => answer(actions.remove(id)) : undefined}
            />
          </div>
        )
      })}
    </section>
  )
}
