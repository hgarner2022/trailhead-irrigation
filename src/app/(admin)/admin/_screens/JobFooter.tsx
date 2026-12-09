"use client"

import { RecordFooter, type FooterAction } from "@/components/blocks/RecordFooter"
import { collectAmount } from "./jobs-model"
import type { Pass } from "@/lib/admin/types"
import { useMedia } from "@/components/blocks/use-media"
import type { JobBar, JobBarId } from "./job-footer-model"
import { phoneBar } from "./job-footer-phone"
import type { JobFacts } from "./job-panel-model"
import { useOpenVisit } from "./RecordHost"

// The job panel's footer, a `RecordFooter`: one filled primary, the next step for this job (`footerPlan`: Add a line for a job waiting on a
// quote, Open visit while a visit is ahead, Collect $145 for work complete and unpaid, which opens How is this paid?), up to two
// outlines, More (Record the payment, Resend confirmation, Open in Stripe) and the one destructive ghost at the far right (Cancel pass or
// Cancel job). `jobBar` says which. A tech has no buttons. Open visit opens that visit's panel in place of this one; the customer is
// a link in the facts.

export interface JobFooterProps {
  facts: JobFacts
  bar: JobBar
  nextVisitId?: string
  pass?: Pass
  pending: boolean
  /** opens How is this paid?: the card, check, Venmo, cash, an invoice */
  onCollect: () => void
  onAddVisit: () => void
  onAddLine: () => void
  onChangePass: () => void
  onSendCardUpdateLink: () => void
  onResendConfirmation: () => void
  onCancelPass: () => void
  onCancelJob: () => void
}

/** Every button the job bar can draw, by id: the page's header uses these in the visit's More when a visit leads. */
export function useJobActs({ facts, nextVisitId, pass, pending, onCollect, onAddVisit, onAddLine, onChangePass, onSendCardUpdateLink, onResendConfirmation, onCancelPass, onCancelJob }: Omit<JobFooterProps, "bar">): Record<JobBarId, FooterAction> {
  const openVisit = useOpenVisit()
  return {
    "add-line": { label: "Add a line", onClick: onAddLine },
    "open-visit": openVisit && nextVisitId ? { label: "Open visit", onClick: () => openVisit(nextVisitId) } : { label: "Open visit", href: nextVisitId ? `/admin/schedule?visit=${encodeURIComponent(nextVisitId)}` : undefined },
    collect: { label: `Collect $${collectAmount(facts.row).toLocaleString("en-US")}`, onClick: onCollect, disabled: pending },
    "new-visit": { label: "New visit", onClick: onAddVisit },
    record: { label: "Collect payment", onClick: onCollect, disabled: pending },
    "change-pass": { label: "Change the pass", onClick: onChangePass },
    "card-link": { label: "Send card link", onClick: onSendCardUpdateLink, disabled: pending },
    resend: { label: "Resend confirmation", onClick: onResendConfirmation, disabled: pending },
    stripe: { label: "Open in Stripe", href: pass?.stripeUrl, external: true },
    "cancel-pass": { label: "Cancel pass", onClick: onCancelPass },
    "cancel-job": { label: "Cancel job", onClick: onCancelJob },
  }
}

export function JobFooter({ bar: laptopBar, destructiveInMenu, ...rest }: JobFooterProps & { /** the page header: the destructive action goes inside More */ destructiveInMenu?: boolean }) {
  // below md the footer is the primary and More (the outlines and the cancel go under More); the laptop's footer is unchanged
  const phone = useMedia("(max-width: 767px)")
  const bar = phone ? phoneBar(laptopBar) : laptopBar
  const act = useJobActs(rest)
  const secondary = bar.secondary.map((id) => act[id])
  return (
    <RecordFooter
      primary={bar.primary ? act[bar.primary] : undefined}
      secondary={secondary.length === 0 ? undefined : secondary.length === 1 ? [secondary[0]!] : [secondary[0]!, secondary[1]!]}
      more={bar.more.map((id) => act[id])}
      destructive={bar.destructive ? act[bar.destructive] : undefined}
      destructiveInMenu={destructiveInMenu}
    />
  )
}
