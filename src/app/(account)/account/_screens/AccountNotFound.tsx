"use client"

import Link from "next/link"
import { EmptyState } from "@/components/blocks/EmptyState"
import { Button } from "@/components/ui/button"
import { TextRyan } from "@/components/blocks/TextRyan"
import { useCompany } from "@/components/blocks/company-context"
import { PageContainer } from "@/components/ui/page-container"

// What /account/* says when a visit (or receipt) cannot be opened (UX audit row 3): the account header comes from the account layout around it, this is the body. The way on is
// the customer's visits, or Ryan. Pure render; a client component for the company's first name (`useCompany`).

export const accountNotFoundLine = (name: string) => `We can't open that visit. Go to your visits, or text ${name}.`
export const ACCOUNT_NOT_FOUND_LINE = accountNotFoundLine("Ryan")

export function AccountNotFound() {
  const company = useCompany()
  return (
    <PageContainer as="main" width="form" data-slot="account-not-found" className="py-10">
      <EmptyState
        scene="compass"
        size="page"
        titleAs="h1"
        title="We can't open that"
        line={accountNotFoundLine(company.contactName)}
        action={
          <div className="space-y-4">
            <Button asChild size="lg">
              <Link href="/account/visits">Go to your visits</Link>
            </Button>
            <TextRyan message="a link in my Trailhead account did not open." why={false} quiet />
          </div>
        }
      />
    </PageContainer>
  )
}
