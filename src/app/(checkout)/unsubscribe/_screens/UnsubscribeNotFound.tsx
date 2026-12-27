"use client"

import Image from "next/image"
import { EmptyState } from "@/components/blocks/EmptyState"
import { TextRyan } from "@/components/blocks/TextRyan"
import { Card, CardContent } from "@/components/ui/card"
import { useCompany } from "@/components/blocks/company-context"

// What /unsubscribe says when the link is wrong, old or missing: the link is the problem, the way on is Ryan. Same card as the page, no marketing chrome. Pure render; a client component for the company's details (`useCompany`).

export const unsubscribeNotFoundLine = (name: string) => `This link is old or wrong. Text ${name}.`
export const UNSUBSCRIBE_NOT_FOUND_LINE = unsubscribeNotFoundLine("Ryan")

export function UnsubscribeNotFound() {
  const company = useCompany()
  return (
    <main data-slot="unsubscribe-not-found" className="flex min-h-dvh justify-center px-4 py-8 sm:py-12">
      <Card className="h-fit w-full max-w-(--page-form)">
        <CardContent className="p-5 pt-5 sm:p-8 sm:pt-8">
          <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={57} height={40} className="h-12 w-auto" priority />
          <EmptyState
            scene="compass"
            size="page"
            titleAs="h1"
            title="We can't open that link"
            line={unsubscribeNotFoundLine(company.contactName)}
            className="mt-5"
            action={<TextRyan message="my unsubscribe link did not open." why={false} quiet />}
          />
        </CardContent>
      </Card>
    </main>
  )
}
