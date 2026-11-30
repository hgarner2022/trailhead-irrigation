// For the stories and tests: the names of the filled buttons on a screen (the default button's resting fill), so "one filled button" can be asserted (docs/DESIGN.md, the one primary).
export const filledButtons = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>("[data-slot=button]")].filter((b) => b.className.includes("bg-primary-dark")).map((b) => b.textContent?.trim())
