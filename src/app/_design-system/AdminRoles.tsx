import { ROLE_TABLE } from "@/lib/roles-table"
import { DsGroup, DsItem } from "./ds-kit"

// Design system / Admin, Roles: the two-role table, read from `src/lib/roles-table.ts` (the same words as `docs/ROLES.md`). Pure.

export function AdminRoles() {
  return (
    <DsGroup title="Roles" line="Two roles, Admin and Tech. A tech sees only their own schedule and can do the rest of the work.">
      <DsItem name="What each role can do" use="Who sees which schedule is `schedulePeopleFor`, never a role check on a screen. Later: a tech lead is a tech whose list includes their team; no new role needed.">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th scope="col" className="py-2 pr-4 font-semibold">What</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Admin</th>
              <th scope="col" className="py-2 font-semibold">Tech</th>
            </tr>
          </thead>
          <tbody>
            {ROLE_TABLE.map((r) => (
              <tr key={r.what} className="border-b border-border last:border-0">
                <th scope="row" className="py-2 pr-4 font-medium text-foreground">{r.what}</th>
                <td className="py-2 pr-4">{r.admin}</td>
                <td className="py-2">{r.tech}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DsItem>
    </DsGroup>
  )
}
