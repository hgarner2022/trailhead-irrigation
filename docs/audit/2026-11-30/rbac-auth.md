# Auth and RBAC for Trailhead: Clerk vs Auth.js vs others (research date 2026-11-30)

## What the repo does today (read from code)
- Auth.js v5 beta (`next-auth ^5.0.0-beta.32`), Resend email-link provider, **JWT sessions**, Drizzle adapter (`src/auth.ts`). Only emails on the `person` table (active) or a customer on file may sign in (`mayCompleteSignIn`).
- At sign-in, a `PersonPrincipal` (type admin|customer, role, customerId) is **baked into the JWT** (`jwt` callback, `src/auth.ts`). The role is never re-read per request.
- `callApi` (`src/api/core/call.ts`) is the single gate: scope check, zod input, rate limit, idempotency, output schema, one `api_call` row per call. Scopes: read / collect / write / admin. `ROLE_SCOPES` (`src/lib/auth/principal.ts`): owner, admin, manager = all four; tech = read + collect. Handler flags `checkout`, `own-invoice`, `visitLink`, `customerSelf` implement the "no session" cases; `onlyVisitId` pins a text-link visitor to one visit id.
- API keys: `th_live_` prefix, HMAC-hashed, scoped; `admin` scope grantable only by an owner.
- Gate code / access note / phone hidden from techs by `gateYard` (customers handlers). Photos have a real per-visit tech rule (`src/api/v1/photos/access.ts`).

## Key point
Your authorization model (principals, scopes, handler flags, signed links, API keys) is already custom and good. **None of the candidate vendors replace it.** A vendor would replace only: sign-in UI, session issuance, user store, MFA, revocation. The decision is about that thin layer.

## Comparison (pricing read from vendor pages 2026-11-30; "page" = fetched)
| | Auth.js (keep) | Clerk | WorkOS AuthKit | Better Auth | Supabase Auth | Stytch | Descope |
|---|---|---|---|---|---|---|---|
| Cost at 3 staff + 2k-10k customers | $0 (Resend sends only) | Hobby free to 50,000 MRU; Pro $25/mo ($20 annual). | Free to 1M MAU | $0 (library) | Free 50k MAU; Pro from $25 | Free 10k MAU, then per-MAU (rate not stated on page) | Free 7,500 MAU; Pro from $249/mo (10k MAU) |
| Pricing traps | none | See below | Audit log streaming $125/mo, retention $99/mo; RBAC not mentioned on pricing page | You run it | Phone MFA add-on $75/mo | SSO beyond 5 = $125 each; brand removal $99 | Free tier hard-stops at 7,500 MAU (a 10k customer base is over it); Pro $249 |
| Passwordless email link | yes (today) | yes (inference: Clerk supports email link/code; not re-verified on a docs page) | magic auth included | magic-link plugin (not verified) | yes | yes | yes (free tier) |
| Staff RBAC | DIY (you have it) | Org roles/permissions need the B2B add-on; custom roles $100/mo Enhanced | not confirmed | Admin plugin: roles, permissions, revoke sessions (search result, not official page read) | DIY via RLS/claims (inference) | RBAC on free tier | RBAC on free tier |
| MFA for owner | no (DIY) | Pro and up | included | plugin (inference) | basic on all plans | listed, unclear | unclear |
| Revoke a tech's session | no (JWT) | yes (server-side sessions) | yes (inference) | yes (`revokeUserSessions`) | yes | yes | yes |
| Audit log | your `api_call` + `event` | Admin Logs only on Business $300/mo, 30 days | extra-cost streaming | DIY | DIY | DIY | DIY |
| Lock-in | none | high: user ids, JS SDK in every route, middleware | medium | low (data in your DB) | medium | medium | medium |
| Mobile token auth | DIY | yes (SDKs; inference) | yes | Expo plugin exists (not verified) | yes | yes | yes |
| Status risk | **Auth.js joined Better Auth; v5 still "beta"** | stable vendor | stable vendor | rising | stable | stable | stable |

Clerk traps (page): billing is "Monthly Retained Users" (a user counts only if they return 24+ hours after signup), not MAU, which helps a seasonal customer base. Organizations (MROs): 100 included, $1 each above; you do not need them for a single-tenant company. Separate: custom roles ($100/mo), audit trail ($300/mo Business), SMS $0.01 each, MFA not on free plan. Realistic Clerk bill for you: $25/mo (Pro, for MFA/session control) to ~$125/mo if you buy custom roles. Clerk also states a 0.7% fee only for its billing product, which you don't use.

## Recommendation
**Do not send the system into Clerk now. Keep your principal/scope model, keep Auth.js short-term, and fix the five real gaps in your own code. If a vendor is wanted, use it for sign-in only, and plan the swap behind your existing `auth()` seam.** Reasons:
1. Clerk's value (UI, MFA, revocation) is real, but its RBAC would duplicate `ROLE_SCOPES`, and the dangerous gaps are in *your* authorization code, which Clerk does not fix.
2. Customers' passwordless link + signed one-visit link + public checkout principals are all custom and stay custom under any vendor. Clerk cannot express `onlyVisitId` without you keeping it.
3. Lock-in: Clerk user ids and middleware would touch `proxy.ts`, `api-ctx.ts`, `account-principal`, adapter and every email flow; the customers table needs syncing via webhooks (inference: this is the usual Clerk pattern).
4. Auth.js is now owned by Better Auth and still beta (authjs.dev). That is a maintenance risk, not an emergency; the migration target with least lock-in is **Better Auth** (data stays in your Postgres, has session revocation, admin plugin, Expo). I have not read its official docs in depth; verify before committing.
5. Cost is not the differentiator: everything is $0 to $25/mo at your size except Descope (free tier too small, then $249).

If the owner insists on a vendor: Clerk Pro ($25) is acceptable, **staff only**, keeping customers on Auth.js email link, and keeping roles in your `person` table (read per request), not in Clerk metadata. Do not buy the B2B add-on or Business plan.

## Gaps in RBAC today (concrete)
1. **Admin can change settings and keys.** `ROLE_SCOPES.admin` includes `admin`; settings.update, payments (line 62), invoices (118), areas, apiKeys list all require `admin`. Your stated rule (office admin cannot change settings or keys) is not enforced. Needs a distinct owner-only scope (e.g. `settings`) or split `admin` scope.
2. **No session revocation / stale role.** JWT carries principal for the token lifetime (no `maxAge` set; Auth.js default is 30 days, inference from library default). Deactivating a tech (`person.active=false`) or demoting an admin does not take effect until the cookie expires. `auth_session` table exists but is unused under JWT. Fix: on each `ctxFromSession`, re-read `person` (active, role) from DB, or use a short JWT plus a `session_version` column.
3. **Tech row-level scoping is partial.** Photos scope a tech to their own visits, but the principal/scope layer has no "own visits only" notion; `read` scope lets a tech read every visit, customer, job (and money fields) through handlers unless each handler strips it. Needs one `visibleVisits(ctx)` filter used by every list/get, plus tests that a tech call returns nothing for others' visits.
4. **Sensitive-field masking is by convention.** `gateYard` is called in specific handlers; one missed handler leaks the gate code. Better: mask in the output schema layer by principal.
5. **No MFA for owner/admin.** Email-link-only sign-in for the person who can refund and mint keys. Add MFA or at minimum a step-up (re-send link within 5 minutes) for refund, key creation, role change.
6. **Audit of who did what is half there.** `api_call` records principal, path, status but not the target record or the before/after; `event.who` is an email string for some. Add actor id + record id on every write; make it append-only and viewable by owner.
7. **Staff email-link risk:** anyone controlling a staff mailbox is that staff. No device list, no "new device" notice, no per-user session list.
8. **Signed visit links** are 30 days and bearer: acceptable, but add revoke (rotate a per-customer secret) and make sure they are single-visit read-only plus the bounded actions you have.
9. **Mobile later:** cookies only today; bearer path exists for API keys only. A mobile app needs per-user refresh/access tokens, not a staff API key.

## Smallest safe path
**Now (days, no vendor):** (a) re-read person row per request; honor `active` and role; set JWT maxAge to ~8 h for staff; (b) add owner-only scope and move settings, keys, role changes onto it; (c) central `visibleVisits` for techs plus masking in output; (d) audit columns; (e) step-up for refund/keys. Add tests for each (a tech cannot read others' visits, admin cannot PATCH settings).
**Next (weeks):** owner MFA (TOTP/passkey) via Better Auth or Clerk-for-staff; decide whether to migrate off Auth.js beta (Better Auth first choice, same Drizzle/Postgres).
**Later:** mobile token auth when the app is real; per-user access tokens validated through the same `callApi` seam.

## Three risks that would change my answer
1. **Staff count grows (say 10+) with frequent turnover, or a compliance/insurance request for MFA, audit and SOC2:** then Clerk Business or WorkOS earn their cost.
2. **Auth.js v5 beta stalls or has a security issue:** move to Better Auth immediately (not Clerk).
3. **A mobile app ships soon with staff on phones:** then a vendor with ready token/refresh flows (Clerk, WorkOS, Better Auth Expo) saves real work; reassess the build-vs-buy.

## Sources actually read
- https://clerk.com/pricing (via fetch summary; the page's own plan/MRU/MRO/add-on figures)
- https://workos.com/pricing
- https://stytch.com/pricing
- https://supabase.com/pricing
- https://www.descope.com/pricing
- https://authjs.dev/getting-started/migrating-to-v5 (Auth.js joined Better Auth; install via @beta)
- Search results only (not opened): https://better-auth.com/docs/plugins/admin (roles, `revokeUserSession(s)`); I did not read Better Auth magic link or Expo docs.
- Repo files: src/auth.ts, src/api/core/call.ts, context.ts, src/lib/auth/{principal,allow,gate,types,session,people,api-key}.ts, src/lib/admin/api-ctx.ts, src/db/schema.ts (person, authSession), src/api/v1/photos/access.ts.
- Inference (not verified on a page): Clerk email-link support, Clerk/WorkOS mobile and revocation details, JWT default 30-day lifetime, Clerk-webhook customer sync.
