"use client"

import { Fragment } from "react"
import { Briefcase, CalendarDays, FileText, Inbox, Phone, Receipt, UserPlus, Users } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { RecordKey } from "@/lib/admin/record-url"
import type { SearchHit } from "@/lib/admin/search-hit"

// Cmd or Ctrl+K (docs/plans/2026-11-18-admin-holistic-design.md, section 4): one box over every screen that finds a customer, a job or a day's work by
// name, street, phone or pass number, and a quote or an invoice by its number, and opens the record. The matching is the server's (`onSearch`, asked after a short pause so a fast typist
// asks once); the box only lists what comes back, three groups, a row each with what it is under its name. Choosing one calls `onOpen` and closes.
// Nothing needs the keyboard: the shell also has a Search button. The group "Days" is a visit; the word is kept to the panels.

export interface CommandSearchProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSearch: (query: string) => Promise<SearchHit[]>
  onOpen: (hit: SearchHit) => void
  /** what the box starts with (a story that shows a search's results) */
  defaultQuery?: string
  /** one action under the results, always there (the field's "New customer"): choosing it closes the box */
  action?: { label: string; onSelect: () => void }
  /** the order of the groups (the field app: customers, then their stops, then the documents); the rail's order when left out */
  order?: readonly SearchHit["kind"][]
  /** the pause after the last key before asking, in milliseconds */
  delay?: number
}

// the groups in the rail's order: Customers, Requests, Quotes, Jobs, Invoices, then the days
const GROUPS: { kind: RecordKey | "request" | "quote" | "invoice"; heading: string; icon: typeof Users }[] = [
  { kind: "customer", heading: "Customers", icon: Users },
  // a request still waiting (New and Seen) is found here and nowhere else; once a job is made of it, its customer and job are (docs/plans/2026-11-20-requests-and-quotes-research.md, 4.7)
  { kind: "request", heading: "Requests", icon: Inbox },
  // a quote is found by its number ("Q-2026-0005") or its customer's name and opens its own page (Hannah, Nov 20 2026)
  { kind: "quote", heading: "Quotes", icon: FileText },
  { kind: "job", heading: "Jobs", icon: Briefcase },
  // an invoice is found by its number ("INV-2026-0042") or its customer's name and opens its own page (Hannah, Nov 25 2026, as Jobber's search does)
  { kind: "invoice", heading: "Invoices", icon: Receipt },
  { kind: "visit", heading: "Days", icon: CalendarDays },
]

export function CommandSearch({ open, onOpenChange, onSearch, onOpen, delay = 150, defaultQuery, action, order }: CommandSearchProps) {
  const pick = (hit: SearchHit) => {
    onOpenChange(false)
    onOpen(hit)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="command-search" showCloseButton={false} className="top-[20%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="sr-only">
          <DialogTitle>Search</DialogTitle>
          <DialogDescription>Find a customer, a job or a day by name, street, phone or number.</DialogDescription>
        </DialogHeader>
        <SearchBox order={order} onSearch={onSearch} onPick={pick} delay={delay} defaultQuery={defaultQuery} action={action ? { label: action.label, onSelect: () => (onOpenChange(false), action.onSelect()) } : undefined} />
      </DialogContent>
    </Dialog>
  )
}

/** The box and its list. It is mounted only while the dialog is open, so every opening starts empty. */
function SearchBox({ onSearch, onPick, delay, defaultQuery, action, order }: { order?: CommandSearchProps["order"]; onSearch: CommandSearchProps["onSearch"]; onPick: (hit: SearchHit) => void; delay: number; defaultQuery?: string; action?: CommandSearchProps["action"] }) {
  const [query, setQuery] = useState(defaultQuery ?? "")
  const [found, setFound] = useState<{ text: string; hits: SearchHit[] }>({ text: "", hits: [] })
  const latest = useRef(0)
  const text = query.trim()
  useEffect(() => {
    const turn = ++latest.current
    if (text.length < 2) return
    const timer = setTimeout(() => {
      onSearch(text)
        .catch((): SearchHit[] => [])
        // a slower answer to an earlier question never replaces the newer one
        .then((hits) => turn === latest.current && setFound({ text, hits }))
    }, delay)
    return () => clearTimeout(timer)
  }, [text, delay, onSearch])
  const ready = text.length >= 2
  const waiting = ready && found.text !== text
  const hits = ready && !waiting ? found.hits : []
  return (
    <Command label="Search" shouldFilter={false} className="rounded-lg">
      <CommandInput value={query} onValueChange={setQuery} placeholder="Search by name, street, phone or number" />
      <CommandList className="max-h-[60vh]">
        {hits.length === 0 && (
          // the list is never empty (an empty listbox is not valid): with nothing to choose it holds one line, which cannot be chosen
          <CommandItem disabled value="no-results" role={waiting ? "status" : undefined} className="justify-center py-6 text-center text-muted-foreground data-[disabled=true]:opacity-100">
            {!ready ? "Type a name, a street, a phone number or a pass number." : waiting ? "Searching…" : "Nothing found. Check the spelling or try the street."}
          </CommandItem>
        )}
        {(order ? [...GROUPS].sort((a, b) => (order.indexOf(a.kind) + 1 || 99) - (order.indexOf(b.kind) + 1 || 99)) : GROUPS).map(({ kind, heading, icon: Icon }) => {
          const rows = hits.filter((h) => h.kind === kind)
          return rows.length === 0 ? null : (
            <CommandGroup key={kind} heading={heading}>
              {rows.map((hit) => (
                <Fragment key={`${kind}-${hit.id}`}>
                  <CommandItem value={`${kind}-${hit.id}`} onSelect={() => onPick(hit)} className="min-h-(--control-touch)">
                    {hit.seeAll ? (
                      <span data-slot="search-see-all" className="min-w-0 truncate type-admin-label text-primary-dark">{hit.title}</span>
                    ) : (
                      <>
                        <Icon className="text-muted-foreground" aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-foreground">{hit.title}</span>
                          {hit.detail && <span className="block truncate type-admin-meta text-muted-foreground">{hit.detail}</span>}
                          {hit.contact && <span className="block truncate type-admin-meta text-muted-foreground">{hit.contact}</span>}
                        </span>
                      </>
                    )}
                  </CommandItem>
                  {/* the phone's Call is the row under the person (an option inside an option is not valid), one press: the phone's own dialer */}
                  {hit.callHref && (
                    <CommandItem value={`${kind}-${hit.id}-call`} onSelect={() => window.location.assign(hit.callHref!)} className="min-h-(--control-touch) pl-9">
                      <Phone className="text-navy" aria-hidden />
                      <span className="font-medium text-navy">{`Call ${hit.title.split(" ")[0]}`}</span>
                    </CommandItem>
                  )}
                </Fragment>
              ))}
            </CommandGroup>
          )
        })}
        {action && (
          <CommandGroup>
            <CommandItem value="search-action" onSelect={action.onSelect} className="min-h-(--control-lg)">
              <UserPlus className="text-muted-foreground" aria-hidden />
              <span className="font-medium text-foreground">{action.label}</span>
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  )
}
