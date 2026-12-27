import { PageContainer } from "@/components/ui/page-container"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"

// Shown for an address under /admin that is not a page.
export default function AdminNotFound() {
  return (
    <PageContainer as="main" width="form" className="py-16">
      <AdminErrorState kind="not-found" />
    </PageContainer>
  )
}
