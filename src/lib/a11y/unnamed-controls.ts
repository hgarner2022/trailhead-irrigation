// The accessible-name check of the team phone app (Dec 3 2026; matters for people on a screen reader and for AI agents that drive the app by its accessibility tree): every button, link, input, select, textarea and
// button-like element that a person or an agent could press must have a name. Pure DOM, so a unit test and the Storybook runner (`.storybook/preview.tsx`, `afterEach`) share it. Hidden elements (`aria-hidden`, `hidden`,
// `display: none`) are not in the tree and are skipped, as are hidden inputs and the disabled-looking decoration inside them.

/** The accessible name of a control, the way a browser builds it for the cases this app has: aria-labelledby, aria-label, a label, the text inside (an image's alt, an svg's aria-label), a placeholder or title. */
function nameOf(el: Element): string {
  const by = el.getAttribute("aria-labelledby")
  if (by) {
    const text = by.split(/\s+/).map((id) => el.ownerDocument.getElementById(id)?.textContent ?? "").join(" ").trim()
    if (text) return text
  }
  const label = el.getAttribute("aria-label")?.trim()
  if (label) return label
  const labels = (el as HTMLInputElement).labels
  if (labels && labels.length > 0) {
    const text = [...labels].map((l) => l.textContent ?? "").join(" ").trim()
    if (text) return text
  }
  const text = (el.textContent ?? "").trim()
  if (text) return text
  const inner = [...el.querySelectorAll("img[alt], svg[aria-label], [aria-label]")].map((n) => n.getAttribute("alt") ?? n.getAttribute("aria-label") ?? "").join(" ").trim()
  if (inner) return inner
  return (el.getAttribute("title") ?? (el.tagName === "INPUT" || el.tagName === "TEXTAREA" ? el.getAttribute("placeholder") : "") ?? "").trim()
}

const CONTROLS = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"], [role="combobox"], [role="textbox"], [role="searchbox"]'

const hidden = (el: Element): boolean => {
  for (let n: Element | null = el; n; n = n.parentElement) {
    if (n.getAttribute("aria-hidden") === "true" || n.hasAttribute("hidden") || n.hasAttribute("inert")) return true
    const style = n.ownerDocument.defaultView?.getComputedStyle(n)
    if (style && (style.display === "none" || style.visibility === "hidden")) return true
  }
  return false
}

/** A short description of each control with no accessible name ("button.flex.min-h-(--control-lg)"), empty when every control is named. */
export function unnamedControls(root: ParentNode): string[] {
  return [...root.querySelectorAll(CONTROLS)].filter((el) => !hidden(el) && nameOf(el) === "").map((el) => `${el.tagName.toLowerCase()}${el.getAttribute("role") ? `[role=${el.getAttribute("role")}]` : ""}${typeof el.className === "string" && el.className ? "." + el.className.split(/\s+/).slice(0, 3).join(".") : ""}`)
}
