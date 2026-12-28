"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronRight, Phone, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { FieldHeader, FieldLoading, OfflineBanner } from "@/components/blocks/field"
import type { SearchHit } from "@/lib/admin/search-hit"
import { FieldShell } from "./FieldShell"

// The Search tab (Jobber's Search, Dec 3 2026): the box, the customers you saw most recently, and a chip for each kind of list (Customers, Requests, Quotes, Jobs, Invoices). It is the only way to the lists. Typing finds people first (with Call
// under the person), then their open visit, then the documents: the office's own search (`searchField`). A tech's chips and results are his own only.

export interface SearchChip {
  id: string
  label: string
}

export interface SearchScreenProps {
  recent: { id: string; name: string; line: string }[]
  chips: SearchChip[]
  onSearch: (q: string) => Promise<SearchHit[]>
  onOpenHit: (hit: SearchHit) => void
  onOpenRecent: (id: string) => void
  onList: (id: string) => void
  defaultQuery?: string
  offline?: { waiting: number }
}

const rowClass = "flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 py-2 text-left outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"

export function SearchScreen({ recent, chips, onSearch, onOpenHit, onOpenRecent, onList, defaultQuery = "", offline }: SearchScreenProps) {
  const [query, setQuery] = useState(defaultQuery)
  const [found, setFound] = useState<{ text: string; hits: SearchHit[] } | null>(null)
  const latest = useRef(0)
  const text = query.trim()
  useEffect(() => {
    const turn = ++latest.current
    if (text.length < 2) return
    const timer = setTimeout(() => void onSearch(text).catch((): SearchHit[] => []).then((hits) => turn === latest.current && setFound({ text, hits })), 150)
    return () => clearTimeout(timer)
  }, [text, onSearch])
  const ready = text.length >= 2
  const waiting = ready && found?.text !== text
  const hits = ready && !waiting ? (found?.hits ?? []) : []
  return (
    <FieldShell banner={offline && <OfflineBanner waiting={offline.waiting} />} header={<FieldHeader title="Search" />}>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" aria-label="Search" placeholder="Search by name or street" value={query} onChange={(e) => setQuery(e.target.value)} className="h-12 pl-10" />
      </div>
      {!ready && (
        <>
          <div role="group" aria-label="Lists" data-slot="search-chips" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]">
            {chips.map((c) => (
              <button key={c.id} type="button" onClick={() => onList(c.id)} className="flex min-h-(--control-touch) shrink-0 cursor-pointer items-center rounded-lg border border-border bg-card px-4 type-admin-label text-navy outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
                {c.label}
              </button>
            ))}
          </div>
          {recent.length > 0 && (
            <section aria-labelledby="search-recent" data-slot="search-recent" className="flex flex-col gap-2">
              <SectionHeading id="search-recent" level={2} size="section">Recent</SectionHeading>
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                {recent.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => onOpenRecent(r.id)} className={rowClass}>
                      <span className="flex min-w-0 flex-col">
                        <span className="type-admin-label text-navy [overflow-wrap:anywhere]">{r.name}</span>
                        <span className="type-admin-meta text-muted-foreground [overflow-wrap:anywhere]">{r.line}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {ready && waiting && <FieldLoading label="Searching" />}
      {ready && !waiting && hits.length === 0 && <p className="type-admin-body text-muted-foreground">Nothing found. Check the spelling or try the street.</p>}
      {hits.length > 0 && (
        <ul role="listbox" aria-label="Results" data-slot="search-results" className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {hits.map((hit) => (
            <li key={`${hit.kind}-${hit.id}`} role="presentation">
              <button type="button" role="option" aria-selected={false} onClick={() => onOpenHit(hit)} className={rowClass}>
                <span className="flex min-w-0 flex-col">
                  <span className="type-admin-label text-navy [overflow-wrap:anywhere]">{hit.title}</span>
                  {hit.detail && <span className="type-admin-meta text-muted-foreground [overflow-wrap:anywhere]">{hit.detail}</span>}
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
              {hit.callHref && (
                <a role="option" aria-selected={false} aria-label={`Call ${hit.title.split(" ")[0]}`} href={hit.callHref} className={`${rowClass} justify-start gap-3 pl-8`}>
                  <Phone className="size-5 text-navy" aria-hidden />
                  <span className="type-admin-label text-navy">{`Call ${hit.title.split(" ")[0]}`}</span>
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </FieldShell>
  )
}
