// A loose text link is one 20px line, too short to tap on a phone. This gives it a 44px tap height below `md` without moving or
// restyling anything: an invisible ::after reaching 12px above and below the line. Use it only where the link has at least 12px of
// clear space above and below (a gap, a padding), so two tap areas never overlap. (Visual audit, Dec 26 2026, batch A.)
export const TAP_44 = "relative max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-3"
