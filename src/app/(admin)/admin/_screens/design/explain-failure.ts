// A story's play function that fails on a busy machine says only "unable to find role dialog", which is not enough to tell a slow render from a
// wrong screen. `explainFailure` runs the play and, when it throws, rethrows the same error with what was on the page at that moment: the open
// dialogs (role, name, buttons), the live regions and the text on the page. The next flicker then explains itself in the log. Test-only.

const clip = (text: string, max = 1500) => (text.length > max ? `${text.slice(0, max)} ...(${text.length - max} more characters)` : text)
const words = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim()

/** What a person would see on the page right now, in words. */
export function screenReport(root: Document = document): string {
  const dialogs = Array.from(root.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open]')).map((d) => {
    const name = d.getAttribute("aria-label") ?? words(root.getElementById(d.getAttribute("aria-labelledby") ?? "") ?? d.querySelector("h1, h2, h3") ?? d).slice(0, 60)
    const buttons = Array.from(d.querySelectorAll("button")).map((b) => words(b) || b.getAttribute("aria-label") || "(no name)")
    return `  dialog "${name}" state=${d.getAttribute("data-state") ?? "none"} buttons=[${buttons.join(" | ")}]`
  })
  const live = Array.from(root.querySelectorAll('[role="status"], [role="alert"], [aria-live]')).map((l) => words(l)).filter(Boolean)
  return [
    `open dialogs (${dialogs.length}):${dialogs.length ? `\n${dialogs.join("\n")}` : " none"}`,
    `live regions: ${live.length ? live.map((l) => `"${clip(l, 120)}"`).join(", ") : "none"}`,
    `page text: ${clip(root.body.innerText ?? words(root.body))}`,
  ].join("\n")
}

/** Run a play function; on a failure rethrow it with the screen report appended (the original error stays as `cause`). */
export async function explainFailure<T>(label: string, play: () => Promise<T>): Promise<T> {
  try {
    return await play()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const report = screenReport()
    console.error(`[${label}] failed: ${message}\n${report}`)
    throw new Error(`${message}\n\n--- what was on screen when "${label}" failed ---\n${report}`, { cause: error })
  }
}
