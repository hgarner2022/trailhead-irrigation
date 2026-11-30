import { AdminErrorState } from "@/components/blocks/AdminErrorState"

// Shown for an address under /admin that is not a page.
export default function AdminNotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <AdminErrorState kind="not-found" />
    </main>
  )
}
