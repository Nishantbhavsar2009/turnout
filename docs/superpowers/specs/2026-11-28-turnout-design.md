# Turnout — Design

**Tagline:** Turn sign-ups into show-ups.
**Event:** CSC Winter Sparkathon 2026 (theme: technology that brings people together / helps people support one another).
**Hard deadline:** 30 Nov 2026, 00:00 PST = 13:30 IST. Target submission: Sun 29 Nov night IST.
**Owner:** Nishant Bhavsar (solo). Built with Claude (lead) and optionally Codex.

## 1. Why

Helping Hand Society's lakeside clean-up had 50+ sign-ups and ~25 attendees. Free events have a median no-show
rate of ~28% (PheedLoop, 1,070+ events, 2026); small events (10–49) ~32%. People skip when nobody would notice they're
missing and when small practical barriers (no ride, no gloves, unsure where to go) go unsolved.

Turnout's bet: **people show up for people.** Put every volunteer in a small squad with a mission, a role they chose,
a meeting point and someone experienced — and give organizers a clear view of who still needs help before the day.

## 2. Goals / non-goals / anti-goals

Goals
- Organizer can run a real drive end-to-end on a phone or laptop: create → share sign-up link → form squads → confirm
  → resolve barriers → recover from cancellations → check in → impact report.
- Volunteer experience is mobile-first, account-free, under 60 seconds to sign up.
- Judges can experience the full workflow in an isolated demo in ~2 minutes without an account.
- ₹0 to build and run: Supabase free, Vercel Hobby, no paid APIs, no AI calls.

Non-goals (this weekend): SMS/email sending, native apps, multi-organizer teams, drag-and-drop board, AI features,
payments, recurring events.

Anti-goals (failure even if it works)
- Guilt or shaming: no public "no-show" lists, no streak penalties, no reliability scores visible to peers.
- Presenting seeded/simulated data as real outcomes.
- Exposing volunteers' contact details beyond what they opted into.
- Black-box "AI predicts turnout" claims. All dashboards use stated rules.

## 3. Constraints

- Separate repo (`~/Projects/Turnout`), separate Supabase project (`turnout`, ap-south-1, id `wriuueeezovawafpxune`),
  separate Vercel project.
- The server never holds the Supabase service-role key. All database access goes through `SECURITY DEFINER`
  Postgres functions (RPC) that check a hashed capability token. Tables have RLS on and no policies; `anon` can only
  `EXECUTE` the RPC functions.
- Pre-existing TFB code reused only as patterns (server-only Supabase client, honeypot/timing anti-spam, token
  handling, design-token approach) and disclosed in README + Devpost.

## 4. Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | New standalone Next.js + Supabase app, borrowing TFB patterns | Clean code and disclosure; slight setup cost | **Chosen** |
| B | Build inside the TFB repo | 12k lines of unrelated code; muddy "built during hackathon" story | Rejected |
| C | Browser-only (localStorage) | Fastest, but can't take real sign-ups; fails Functionality | Rejected |

Access model: **capability links** (secret admin link per drive, secret personal link per volunteer) instead of
accounts — zero email cost, no passwords, works on any phone. Tokens are 32 random bytes, only SHA-256 hashes stored.

Auth enforcement: **in Postgres RPCs** (not service role in Next.js) — because no service key is needed anywhere and
every read/write is authorized in one place.

## 5. Product

### Roles & surfaces
- **Organizer** — `/new` create drive → receives admin link `/o/<slug>#k=<token>` (token moved into an httpOnly
  cookie; never left in the URL). Dashboard tabs: Readiness · Squads · People · Help · Check-in · Impact.
- **Volunteer** — `/d/<slug>` Luma-style event page + sign-up. After sign-up: personal link `/me/<token>`
  (also stored in cookie) showing their squad, mission, meeting point, roles, checklist, status buttons and personal
  check-in QR. "Invite a friend to my squad" link `/d/<slug>?with=<groupCode>`.
- **Public report** — `/r/<slug>` aggregate impact, only when organizer publishes; no names.
- **Demo** — `/demo` creates an isolated, expiring demo drive with fictional volunteers; a demo console lets the judge
  switch between organizer and volunteer views and trigger simulated replies.

### Sign-up fields
Name (required), contact (optional; phone/email; organizer-only), area (from organizer's list of 2–6 areas),
availability (`full` | `first_half` | `second_half`), experience (`first_time` | `been_before` | `led_before`),
skills (multi: `first_aid`, `photos`, `logistics`, `outreach`, `heavy_lifting`, `local_language`), can offer a ride
(bool), needs (multi: `ride`, `supplies`, `accessibility`, `quiet_task`; plus optional note), share my WhatsApp with
my squad (bool, default false), friend group (via `?with=` code). Honeypot + min fill time.

### Squad formation (deterministic, explainable)
Input: active volunteers (not cancelled), areas, target size `S` (default 5, 3–8), seed.
1. **Units:** friend groups stay together; a group larger than `S` is split into chunks of `S` (conflict recorded).
2. `k = max(1, round(n / S))` squads.
3. **Anchors:** sort units containing `led_before` then `been_before`; each of the first `k` anchors seeds a squad.
4. **Greedy placement:** remaining units (largest first, ties by seeded hash of id) go to the squad with lowest
   marginal cost.
5. **Local search:** up to 400 passes of single-volunteer moves/swaps (never splitting a friend group), accepted only
   if total cost drops. Deterministic for a given seed. "Regenerate" = next seed.

Cost (lower is better), weights fixed in code and shown in the "How squads are formed" panel:
- size deviation from `S`: 10 × |size − S|²
- no experienced member (`been_before`/`led_before`): 40
- area spread: 6 × members not in the squad's most common area
- availability clash (both `first_half` and `second_half` present): 8
- each `ride` need with no `can offer ride` volunteer from same area in squad: 12
- skill coverage: −3 × distinct skills in squad (cap 5)
- newcomers > half the squad: 5 per extra newcomer

Output per squad: members, suggested coordinator (most experienced; tie → seeded), suggested meeting point (squad's
majority area), suggested roles from skills, and **reasons** per volunteer (e.g. "Signed up with Riya", "3 others
from Alkapuri", "Dev can give a ride", "Experienced: led a drive before") plus squad-level **conflicts**
("No experienced volunteer available", "Friend group of 7 split into two squads").

Organizer can: preview → apply, regenerate, move any volunteer to another squad (friend-group warning), change
coordinator, rename squad/edit mission & meeting point.

### Missions, roles, checklist
- Drive has a mission (e.g. "Clear the east bank of Sursagar lake"); each squad gets a sub-mission field
  (default "Zone N of <mission>").
- Role templates per squad: `coordinator` (1), `supplies` (1), `first_aid` (1), `photos` (1). Roles are
  **suggested** to a volunteer; they become filled only when the volunteer taps Accept. Volunteers can also claim any
  open role or release one.
- Checklist: default items (gloves, water bottle, bags, ID) + organizer can add; each volunteer ticks their own;
  squad view shows "4/5 have gloves".

### Status & barriers
Volunteer status: `registered` → `confirmed` | `needs_help` | `cancelled` (can change back any time before check-in).
"I need help" opens a short form (ride / supplies / timing / other + note) → help request (open/resolved, with an
organizer reply shown to the volunteer). Cancelling asks an optional reason and thanks them — no guilt copy.

### Readiness (transparent rules)
Squad states:
- **Ready** — confirmed ≥ min(3, size), coordinator accepted & confirmed, no open help requests.
- **Needs attention** — any open help request, or coordinator missing/not confirmed, or a role unfilled.
- **At risk** — active (non-cancelled) members < 3, or confirmed < half of active within 24 h of start.
Overview: registered, confirmed, waiting, cancelled, open help, squads by state, unfilled roles, and an action list
("Squad Heron has no coordinator — suggest Asha (been before)"). Every rule is visible under "Why?".

### Squad recovery
After a cancellation (or any time), compute suggestions, never auto-apply:
- Squad below 3 active → move one solo volunteer (not in a friend group) from the largest squad, preferring same
  area; or merge with the smallest same-area squad.
- Coordinator cancelled → promote the most experienced confirmed member (suggest, they must accept).
- Ride need orphaned → point to a ride-offering volunteer in another squad of same area.
Organizer taps Approve → applied via RPC; moved volunteer sees "You've joined Squad X" note.

### Check-in
Each volunteer has a unique 10-char check-in code shown as a QR on their page (`/c/<code>`). Organizer scans with their
phone camera; their browser holds the admin cookie → `checkin` RPC. Unique constraint prevents duplicates (second scan
shows "Already checked in at 7:42"). Manual check-in list in dashboard as fallback. Cancelled volunteers can still be
checked in (life happens). Walk-ins: organizer can add a walk-in.

### Impact
- Attendance: checked-in / registered, checked-in / confirmed, per squad.
- Baseline comparison: organizer enters previous event numbers (labelled "entered by organizer").
- Custom metrics: organizer defines up to 5 (label + unit, e.g. "Waste collected, kg") and enters values.
- Feedback (after check-in): 3 taps — "Did you feel part of a team?" (1–5), "Would you come again?" (yes/maybe/no),
  "What would make it easier next time?" (text).
- Shareable report `/r/<slug>` + "share to WhatsApp" link. Demo reports carry a persistent
  "Simulated demo data — not a real event" banner.

## 6. Data model (Postgres, schema `public`, all RLS on, no policies)

`drives`(id, slug uniq, title, org_name, mission, starts_at, ends_at, location, areas text[], squad_size,
checklist text[], metrics jsonb, metric_values jsonb, baseline jsonb, report_published bool, is_demo, expires_at,
admin_token_hash, created_at)
`volunteers`(id, drive_id, name, contact, area, availability, experience, skills text[], offers_ride, needs text[],
needs_note, share_contact, group_code, status, cancel_reason, squad_id, token_hash uniq, checkin_code uniq,
checked_items text[], is_simulated, created_at)
`squads`(id, drive_id, name, mission, meeting_point, coordinator_id, reasons jsonb, conflicts jsonb, position)
`squad_roles`(id, squad_id, role_key, volunteer_id, state `open|suggested|accepted`)
`help_requests`(id, volunteer_id, drive_id, kind, note, status, reply, created_at, resolved_at)
`checkins`(volunteer_id pk, drive_id, at, method)
`feedback`(volunteer_id pk, drive_id, team_score, come_again, note)
`activity`(id, drive_id, kind, text, at)

## 7. Security & privacy
- Capability tokens (32 bytes, base64url) → only `sha256` stored; constant-time compare not needed (hash lookup).
- Tokens arrive in URL fragment / first visit and are moved to httpOnly, SameSite=Lax cookies scoped per drive.
- RPCs validate token → drive/volunteer, cap text lengths, validate enums, limit volunteers per drive (500) and
  demo creation (per-IP not available → global cap of 200 live demo drives, 24 h expiry, cleanup on create).
- Volunteer view of squad-mates: first name + initial, area, roles, status; contact only if that mate opted in.
- Demo and real data share tables but every demo row has `is_demo`; demo-only RPCs refuse real drives; reports and
  stats filter by it; the landing page never aggregates across drives.

## 8. Tech
Next.js 16 (App Router, server actions), React 19, TypeScript, plain CSS with tokens (forest `#1E3A2B`,
off-white `#F6F4EE`, lime `#C8F169`, ink `#14201A`), Inter + Instrument Serif via `next/font`, `lucide-react` icons,
`qrcode` for SVG QR, `@supabase/supabase-js` with publishable key server-side only. Tests: `node:test` via `tsx` for
the algorithm and readiness/recovery rules; Playwright smoke if time allows.

## 9. Priorities
- **P0** create drive · sign-up · squad formation + explain + regenerate + move · volunteer page (status, help,
  cancel, roles, checklist, QR) · readiness overview · help resolution · recovery suggestions · check-in · impact
  (attendance, baseline, metrics) · demo with simulation · deploy.
- **P1** feedback · public report · WhatsApp share links · invite-a-friend link · walk-ins.
- **P2** OG images, Playwright e2e, Codex QA pass.

## 10. Left to the builder
Copy wording, squad naming (birds of Gujarat: Flamingo, Kingfisher, Heron, Sarus…), exact layouts, empty states.
