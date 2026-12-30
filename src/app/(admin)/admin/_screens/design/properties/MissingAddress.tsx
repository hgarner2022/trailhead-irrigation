"use client"

import { useState } from "react"
import { MapPin } from "lucide-react"
import { CustomerCard } from "@/components/blocks/CustomerCard"
import { NotesAndHistory } from "@/components/blocks/NotesAndHistory"
import { Notice } from "@/components/blocks/Notice"
import { RecordFooter } from "@/components/blocks/RecordFooter"
import { RecordPage } from "@/components/blocks/RecordPage"
import { SectionCard } from "@/components/blocks/SectionCard"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { useToast } from "@/components/blocks/Toast"
import { listCrumb } from "@/components/blocks/admin-nav"
import { fixturePlaces } from "@/lib/places/fixture"
import { ADDRESS_NEEDED, type PropertyAddress } from "../../address-fields-model"
import { noteOk } from "../job-fixtures"
import { JobPage } from "../JobPage"
import { SendQuoteDialog } from "../quotes/QuoteDialogs"
import { QuoteEditor } from "../quotes/QuoteEditor"
import { historyLines, quoteBand } from "../quotes/QuoteParts"
import { QUOTE_PILL, QUOTES_NOW, quotePageHeading } from "../quotes/quote-model"
import { AddAddressDialog } from "./AddAddressDialog"
import { jobAt, jobWithout, quoteWithout } from "./properties-fixtures"

// PROTOTYPE, nothing wired. A job and a quote whose property has no address yet. Both say it once at the top and both lead with Add address: a job is not scheduled and a quote is not sent until
// it is in, so the words "Address needed" can never reach a customer. The quote page is drawn here from the Quote page's own parts, unchanged, because another session is working in those files.

export function JobMissingAddress({ asking: start = false }: { asking?: boolean }) {
  const toast = useToast()
  const [address, setAddress] = useState<PropertyAddress | null>(null)
  const [asking, setAsking] = useState(start)
  return (
    <>
      <JobPage job={address ? jobAt(address) : jobWithout()} onDo={(label) => label === "Add address" && setAsking(true)} />
      {asking && <AddAddressDialog message="Where is this job? It can be scheduled once the address is in." provider={fixturePlaces} onClose={() => setAsking(false)} onSave={(a) => (setAddress(a), toast("Address saved"))} />}
    </>
  )
}

export function QuoteMissingAddress({ asking: start = false }: { asking?: boolean }) {
  const toast = useToast()
  const [q, setQ] = useState(quoteWithout)
  const [dialog, setDialog] = useState<"address" | "send" | null>(start ? "address" : null)
  // Send pressed first: the address is asked for, and the send goes on from there
  const [sending, setSending] = useState(false)
  const missing = !q.street
  const pill = QUOTE_PILL[q.state]
  const send = () => (setSending(missing), setDialog(missing ? "address" : "send"))
  const price = (id: string, amount: number) => setQ({ ...q, lines: q.lines.map((l) => (l.id === id ? { ...l, amount } : l)) })
  const cancel = (id: string, canceled: boolean) => setQ({ ...q, lines: q.lines.map((l) => (l.id === id ? { ...l, canceled } : l)) })
  const band = quoteBand(q).map((i) => (missing && i.label === "Where" ? { label: "Where", value: ADDRESS_NEEDED, icon: MapPin } : i))
  return (
    <>
      <RecordPage
        crumb={listCrumb("quotes")}
        {...quotePageHeading(q)}
        badges={<StatusPill status={pill.status} label={pill.label} size="lg" />}
        notice={missing ? <Notice tone="page" role="status">{ADDRESS_NEEDED}. Add it to send this quote.</Notice> : undefined}
        band={<SummaryBand items={band} />}
        asideLabel="About this quote"
        actions={<RecordFooter primary={missing ? { label: "Add address", onClick: () => (setSending(false), setDialog("address")) } : { label: "Send a quote", onClick: send }} />}
        aside={
          <>
            <CustomerCard customer={{ id: q.customerId, name: q.customer }} phone={q.phone} address={missing ? [ADDRESS_NEEDED] : [q.street, `${q.town}, CO`]} channel={q.contact} />
            <SectionCard title="Notes and history" id="notes-h">
              <NotesAndHistory bare lines={historyLines(q.history)} onAddNote={noteOk} now={new Date(QUOTES_NOW)} />
            </SectionCard>
          </>
        }
      >
        <QuoteEditor quote={q} sendOnPhone={false} onPrice={price} onCancelLine={(id) => cancel(id, true)} onRestoreLine={(id) => cancel(id, false)} onEditLine={() => undefined} onAddLine={() => undefined} onDeposit={(depositDraft) => setQ({ ...q, depositDraft })} onSend={send} />
      </RecordPage>
      {dialog === "address" && (
        <AddAddressDialog
          message={`Where is ${q.first}'s yard? The quote names it.`}
          provider={fixturePlaces}
          onClose={() => setDialog((d) => (d === "address" ? null : d))}
          onSave={(a) => {
            setQ({ ...q, street: a.street, town: a.town })
            toast("Address saved")
            if (sending) setDialog("send")
          }}
        />
      )}
      {dialog === "send" && <SendQuoteDialog quote={q} onClose={() => setDialog(null)} onSend={() => void toast(`Quote ${q.id} sent to ${q.first}`)} />}
    </>
  )
}
