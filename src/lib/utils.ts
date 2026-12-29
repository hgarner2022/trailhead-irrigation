import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// A type role (`type-body`, `type-admin-label`, ...) sets the font size and the line height, so the merger treats it as a size: a role handed to a Button, a Label or a dialog
// title replaces that component's own `text-sm` and `leading-none`, exactly as a raw size would, and the later of a role and a raw size wins (Dec 28 2026: before this a role
// handed to such a component silently lost to the component's size in the CSS). The list is every `@utility type-*` in the CSS (`utils.test.ts` holds it to them).
export const TYPE_ROLES = ["type-admin-body", "type-admin-caption", "type-admin-card", "type-admin-dense", "type-admin-figure", "type-admin-label", "type-admin-meta", "type-admin-section", "type-admin-title", "type-body", "type-caption", "type-figure", "type-heading", "type-item", "type-label", "type-meta", "type-option", "type-ui-fine", "type-ui-small", "type-ui-body", "type-ui-large", "type-ui-xl", "type-ui-2xl", "type-ui-3xl", "type-ui-4xl", "type-site-body", "type-site-card", "type-site-fine", "type-site-large", "type-site-small", "type-site-xl", "type-site-figure", "type-site-heading", "type-site-hero", "type-site-lead", "type-site-stat", "type-site-sub", "type-site-title", "type-title", "type-value"] as const

const twMerge = extendTailwindMerge({ extend: { classGroups: { "font-size": [...TYPE_ROLES] } } })

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
