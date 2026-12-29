"use client"

import { useState, useSyncExternalStore } from "react"
import { CustomerCard } from "@/components/blocks/CustomerCard"
import { NotesAndHistory, type NoteOutcome } from "@/components/blocks/NotesAndHistory"
import { Photos } from "@/components/blocks/Photos"
import { recordHref } from "@/components/blocks/record-preview-model"
import { money } from "@/lib/admin/format"
import { RecordFooter, type FooterAction } from "@/components/blocks/RecordFooter"
import { RecordPage } from "@/components/blocks/RecordPage"
import { SectionCard } from "@/components/blocks/SectionCard"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { useToast } from "@/components/blocks/Toast"
import type { PhotoItem } from "@/lib/photos/types"
import type { TimelineLine } from "@/lib/events/timeline"
import { NOW, noteOk } from "../job-fixtures"
import type { QuoteArchiveReason } from "../requests/request-model"
import type { ServicePick } from "../requests/request-catalogue"
import { AddLineDialog } from "./AddLineDialog"
import { ChangeServiceDialog } from "./ChangeServiceDialog"
import type { SavedItem } from "./saved-items"
import { MISSING_ID, QuoteEditor } from "./QuoteEditor"
import { ApproveByHandDialog, ArchiveQuoteDialog, LineDialog, QuoteReminderDialog, ReviseDialog, SendQuoteDialog } from "./QuoteDialogs"
import { JobMadeCard, QuoteCard, QuoteLines, Revisions, VisitCard, historyLines, quoteBand } from "./QuoteParts"
import { canArchive, canChangeService, canSend, quotePageHeading, quoteTotal, QUOTE_PILL, QUOTES_NOW, VIA_WORDS, type ApprovedJob, type Channel, type DepositHow, type DepositInput, type QuoteRecord } from "./quote-model"
import { useQuoteWorld, type QuoteStore } from "./quote-store"
import { Notice } from "@/components/blocks/Notice"
import { listCrumb } from "@/components/blocks/admin-nav"

// A quote as a page of its own (Hannah, Nov 22 2026: "A quote probably should be [its own thing] until it's approved"), built like the invoice page: the quote number as the title with its
// status pill (no chip in the header), the band (Total, Deposit, Sent, Decision once it is sent), the one Quote editor while it is a Draft (price the lines in their rows, an optional deposit, then Send a quote) or its facts once it is out,
// What's included, Job (once approved: "Job created" with the job's chip), Revisions, and in the aside the one `CustomerCard` (the page's only link to the customer, with the address as text) and Notes and history. A quote has no Property card. While a quote is out its lines are
// locked; Revise marks it Replaced and makes a new Draft from it; Mark approved takes a deposit by check, cash or Venmo and creates the job. Archive asks why and archives the request the
// quote came from. Every action that reaches the customer confirms and states its effect; a result is a toast and the page changes state, never a message in a section. Pure props over a store.

type Dialog = "send" | "service" | "remind" | "revise" | "approve" | "archive" | { line: string } | null

/** What a dialog's action may answer: nothing (it went through) or the words for why it did not, shown in the dialog. */
export type ActionOutcome = void | { ok: false; message: string }

/** What the page's buttons do. The prototype's store does them at once and toasts; the live page's server actions call the API and toast when it answers. */
export interface QuoteActions {
  price: (lineId: string, amount: number) => void
  setLineCanceled: (lineId: string, canceled: boolean) => void
  saveLine: (lineId: string | null, line: { name: string; description?: string; amount: number; quantity?: number }) => ActionOutcome | Promise<ActionOutcome>
  removeLine: (lineId: string) => ActionOutcome | Promise<ActionOutcome>
  setDeposit: (input: DepositInput) => void
  send: (o: { via: Channel | "none"; deposit: { amount: number; percent?: number } | null }) => ActionOutcome | Promise<ActionOutcome>
  changeService: (o: { name: string; price?: number; serviceKey?: string }) => ActionOutcome | Promise<ActionOutcome>
  remind: (o: { via: Channel; line: string }) => ActionOutcome | Promise<ActionOutcome>
  revise: () => ActionOutcome | Promise<ActionOutcome>
  approve: (o: { deposit?: { how: DepositHow; reference?: string }; tell: boolean }) => ActionOutcome | Promise<ActionOutcome>
  archive: (reason: QuoteArchiveReason) => ActionOutcome | Promise<ActionOutcome>
}

export interface QuotePageViewProps {
  quote: QuoteRecord
  /** the job the quote became, when it did */
  job?: ApprovedJob
  /** the other quotes of a revision, by number */
  others: readonly QuoteRecord[]
  actions: QuoteActions
  now?: string
  /** the photos the person sent with the request: they come along to the quote */
  photos?: PhotoItem[]
  /** the quote's story from the events, newest first; the prototype's own history lines when left out */
  timeline?: TimelineLine[]
  /** the live page: the channel is the one the API picks and a reminder takes no extra line */
  live?: boolean
  /** the live page's note box (`events.note` about the quote); a story's adds the note at once */
  onAddNote?: (text: string) => Promise<NoteOutcome>
  /** a dialog a story opens at once; a line is `{ line: "new" }` or a line's id */
  initialDialog?: Dialog
  /** where Change service's picker starts (a story that shows the service being changed) */
  initialServicePick?: ServicePick
  /** a quote just made from a request or by hand: the cursor starts in the first empty price box */
  autoFocusPrice?: boolean
  /** the saved items Add a line searches (the Dec 29 2026 design, for review): given, a line is picked or typed in one dialog and More has no Change service; left out, as the live page does, nothing changes */
  savedItems?: readonly SavedItem[]
}

export interface QuotePageProps {
  store: QuoteStore
  quoteId: string
  now?: string
  /** the photos the person sent with the request: they come along to the quote */
  photos?: PhotoItem[]
  /** a dialog a story opens at once; a line is `{ line: "new" }` or a line's id */
  initialDialog?: Dialog
  /** where Change service's picker starts (a story that shows the service being changed) */
  initialServicePick?: ServicePick
  /** a quote just made from a request or by hand: the cursor starts in the first empty price box */
  autoFocusPrice?: boolean
  /** the saved items Add a line searches (the Dec 29 2026 design, for review): given, a line is picked or typed in one dialog and More has no Change service; left out, as the live page does, nothing changes */
  savedItems?: readonly SavedItem[]
  /** a quote was archived: the host archives the request it came from, with the same reason */
  onArchived?: (quote: QuoteRecord, reason: QuoteArchiveReason) => void
}

const noticeOf = (q: QuoteRecord): string | undefined => {
  if (q.state === "archived") return `Archived as ${q.archived?.reason}.${q.requestId ? ` ${q.first}'s request is archived too.` : ""}`
  if (q.state === "declined") return `${q.first} declined quote ${q.id}. No job was made.`
  if (q.state === "replaced") return `Replaced by ${q.replacedBy}.`
  return undefined
}

/** The prototype's page: the view over the store, each action what Ryan's button does in the store, with the toast it earns. */
export function QuotePage({ store, quoteId, now = QUOTES_NOW, photos, initialDialog = null, initialServicePick, autoFocusPrice, savedItems, onArchived }: QuotePageProps) {
  const toast = useToast()
  const world = useQuoteWorld(store)
  const quote = world.quotes[quoteId]
  if (!quote) return null
  const q = quote
  const actions: QuoteActions = {
    price: (id, amount) => store.updateLine(q.id, id, { amount }),
    setLineCanceled: (id, canceled) => store.updateLine(q.id, id, { canceled }),
    saveLine: (id, l) => {
      const next = { name: l.name, description: l.description || undefined, amount: l.amount, quantity: l.quantity }
      const was = q.lines.find((x) => x.id === id)
      // editing the quote's own service line into something else changes what the quote is for, as Change service did
      if (savedItems && was && was.name === q.service && was.name !== l.name) store.changeService(q.id, { name: l.name, price: l.amount, at: now })
      if (id) store.updateLine(q.id, id, next)
      else store.addLine(q.id, next)
      toast(id ? "Line saved" : "Line added")
    },
    removeLine: (id) => {
      store.removeLine(q.id, id)
      toast("Line removed")
    },
    setDeposit: (input) => store.setDeposit(q.id, input),
    send: ({ via, deposit }) => {
      store.send(q.id, { via, deposit, at: now })
      toast(via === "none" ? `Quote ${q.id} sent without notifying ${q.first}` : `Quote ${q.id} sent to ${q.first} by ${VIA_WORDS[via]}`)
    },
    changeService: ({ name, price }) => {
      store.changeService(q.id, { name, price, at: now })
      toast(`Service changed from ${q.service} to ${name}`)
    },
    remind: ({ via }) => {
      store.remind(q.id, { via, at: now })
      toast(`Reminder sent to ${q.first} by ${VIA_WORDS[via]}`)
    },
    revise: () => {
      const next = store.revise(q.id, now)
      toast(`Quote ${q.id} is Replaced. ${next} is a new Draft.`)
    },
    approve: ({ deposit, tell }) => {
      store.approve(q.id, { by: "Ryan", deposit, at: now })
      toast(tell ? `Quote ${q.id} approved. Job created. ${q.first} was told.` : `Quote ${q.id} approved. Job created. ${q.first} was not told.`)
    },
    archive: (reason) => {
      store.archive(q.id, reason, now)
      onArchived?.(q, reason)
      toast(`Archived as ${reason}`)
    },
  }
  return <QuotePageView quote={q} job={q.jobId ? world.jobs[q.jobId] : undefined} others={Object.values(world.quotes)} actions={actions} now={now} photos={photos} initialDialog={initialDialog} initialServicePick={initialServicePick} autoFocusPrice={autoFocusPrice} savedItems={savedItems} />
}

export function QuotePageView({ quote: q, job, others, actions, now = QUOTES_NOW, photos, timeline, live = false, onAddNote, initialDialog = null, initialServicePick, autoFocusPrice, savedItems }: QuotePageViewProps) {
  const [dialog, setDialog] = useState<Dialog>(initialDialog)
  // the phone app sets `data-field-type` once it has mounted, so this reads it after the first paint
  const phone = useSyncExternalStore(watchPhone, phoneNow, () => false)
  const pill = QUOTE_PILL[q.state]
  const remindedToday = q.reminders.some((r) => r.at.slice(0, 10) === now.slice(0, 10))
  const close = () => setDialog(null)
  const act = (label: string, onClick: () => void, disabled?: boolean): FooterAction => ({ label, onClick, disabled })
  const lineId = typeof dialog === "object" && dialog ? dialog.line : null
  const editLine = lineId && lineId !== "new" ? q.lines.find((l) => l.id === lineId) : undefined
  const archive = canArchive(q, job) ? act("Archive", () => setDialog("archive")) : undefined
  const link = (label: string, href: string): FooterAction => ({ label, href })

  const draftBar =
    q.state === "draft" ? (
      <RecordFooter primary={{ ...act(phone ? `Send to ${q.first}, ${money(quoteTotal(q))}` : "Send a quote", () => setDialog("send"), !canSend(q)), ...(canSend(q) ? {} : { describedBy: MISSING_ID }) }} more={canChangeService(q) && !savedItems ? [act("Change service", () => setDialog("service"))] : undefined} destructive={archive} destructiveInMenu />
    ) : q.state === "sent" ? (
      <RecordFooter primary={act(remindedToday ? "Reminded today" : "Send a quote reminder", () => setDialog("remind"), remindedToday)} secondary={[act("Mark approved", () => setDialog("approve")), act("Revise", () => setDialog("revise"))]} destructive={archive} destructiveInMenu />
    ) : q.state === "approved" && q.jobId ? (
      <RecordFooter primary={link("Open job", recordHref.job(q.jobId))} destructive={archive} destructiveInMenu />
    ) : q.state === "replaced" && q.replacedBy ? (
      <RecordFooter primary={link("Open the new quote", recordHref.quote(q.replacedBy))} />
    ) : archive ? (
      <RecordFooter destructive={archive} destructiveInMenu />
    ) : undefined

  // on the phone the total is always just above the pinned Send ("Total $145" over "Send to Andrea, $145")
  const actionsBar = q.state === "draft" && draftBar && phone ? (
    <div className="flex w-full flex-col gap-2">
      <p data-slot="quote-total" className="flex items-baseline justify-between type-admin-label text-navy">
        <span>Total</span>
        <span className="tabular-nums">{money(quoteTotal(q))}</span>
      </p>
      {draftBar}
    </div>
  ) : (
    draftBar
  )

  const notice = noticeOf(q)
  const done = async (run: () => ActionOutcome | Promise<ActionOutcome>) => (await run()) ?? { ok: true as const }
  return (
    <>
      <RecordPage
        crumb={listCrumb("quotes")}
        {...quotePageHeading(q)}
        badges={<StatusPill status={pill.status} label={pill.label} size="lg" />}
        notice={notice ? <Notice tone="page" role="status">{notice}</Notice> : undefined}
        band={<SummaryBand items={quoteBand(q)} />}
        asideLabel="About this quote"
        actions={actionsBar}
        aside={
          <>
            <CustomerCard customer={{ id: q.customerId, name: q.customer }} phone={q.phone} address={[q.street, `${q.town}, CO`]} channel={q.contact} />
            <SectionCard title="Notes and history" id="notes-h">
              <NotesAndHistory bare lines={timeline ?? historyLines(q.history)} onAddNote={live ? onAddNote : noteOk} now={NOW} />
            </SectionCard>
          </>
        }
      >
        {/* a Draft leads with the one Quote editor: its lines with their prices, the optional deposit and Send a quote. Once the quote is out the same place holds its facts. */}
        {q.state === "draft" ? (
          <QuoteEditor
            quote={q}
            autoFocusPrice={autoFocusPrice}
            sendOnPhone={phone}
            onPrice={actions.price}
            onCancelLine={(id) => actions.setLineCanceled(id, true)}
            onRestoreLine={(id) => actions.setLineCanceled(id, false)}
            onEditLine={(id) => setDialog({ line: id })}
            onAddLine={() => setDialog({ line: "new" })}
            onDeposit={actions.setDeposit}
            onSend={() => setDialog("send")}
          />
        ) : (
          <>
            <QuoteCard quote={q} now={now} />
            <QuoteLines quote={q} />
          </>
        )}
        <JobMadeCard quote={q} job={job} />
        {q.visit && <VisitCard visit={q.visit} />}
        <Revisions quote={q} all={others} />
        {photos && photos.length > 0 && (
          <SectionCard title="Photos" id="photos-h">
            <Photos bare heading={`From ${q.first}`} customerName={q.first} photos={photos} audience="staff" className="[&_ul]:mt-0" />
          </SectionCard>
        )}
      </RecordPage>

      {dialog === "send" && <SendQuoteDialog quote={q} live={live} onClose={close} onSend={(o) => done(() => actions.send(o))} />}
      {dialog === "service" && <ChangeServiceDialog quote={q} initialPick={initialServicePick} onClose={close} onChange={(o) => done(() => actions.changeService(o))} />}
      {dialog === "remind" && <QuoteReminderDialog quote={q} live={live} onClose={close} onSend={(o) => done(() => actions.remind(o))} />}
      {dialog === "revise" && <ReviseDialog quote={q} onClose={close} onRevise={() => done(() => actions.revise())} />}
      {dialog === "approve" && <ApproveByHandDialog quote={q} onClose={close} onApprove={(o) => done(() => actions.approve(o))} />}
      {dialog === "archive" && <ArchiveQuoteDialog quote={q} onClose={close} onArchive={(reason) => done(() => actions.archive(reason))} />}
      {lineId && savedItems && (
        <AddLineDialog
          items={savedItems}
          line={editLine}
          onClose={close}
          onSave={(l) => done(() => actions.saveLine(editLine?.id ?? null, { name: l.name, description: l.description || undefined, amount: l.amount, quantity: l.quantity }))}
          onRemove={editLine ? () => (void actions.removeLine(editLine.id), close()) : undefined}
        />
      )}
      {lineId && !savedItems && (
        <LineDialog
          line={editLine}
          onClose={close}
          onSave={(l) => done(() => actions.saveLine(editLine?.id ?? null, { name: l.name, description: l.description || undefined, amount: l.amount, quantity: l.quantity }))}
          onRemove={editLine ? () => (void actions.removeLine(editLine.id), close()) : undefined}
        />
      )}
    </>
  )
}

/** The phone app (`data-field-type`) names the customer and the amount on the pinned Send ("Send to Andrea, $145"); the office keeps "Send a quote". */
const phoneNow = () => typeof document !== "undefined" && Boolean(document.documentElement.dataset.fieldType) && window.matchMedia("(max-width: 767px)").matches
const watchPhone = (cb: () => void) => {
  const watch = new MutationObserver(cb)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-field-type"] })
  return () => watch.disconnect()
}
