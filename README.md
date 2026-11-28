# Turnout

**Turn sign-ups into show-ups.**

Turnout helps student-run volunteer groups get the people who sign up to actually come. Each volunteer is placed in a
squad of about five from their part of town, with a coordinator who has done a drive before, a job they chose, a meeting
point and, if they need one, a ride. Organizers see which squads need attention before the day, fix problems with
one-tap suggestions, scan people in at the site and share an honest impact report afterwards.

Live: https://turnout-taupe.vercel.app. Demo: https://turnout-taupe.vercel.app/demo (no account, 2 minutes).

Built for the CSC Winter Sparkathon 2026 (theme: technology that brings people together or helps people support one another).

## Why

Helping Hand Society, a student group in Vadodara, ran a lake clean-up with 50+ sign-ups and about 25 attendees.
Across 1,070+ events, free events lose a median of ~28% of registrations and small events (10–49 people) ~32%
(PheedLoop Event Data Lab, 2026). People skip when nobody would notice they're missing and when small, fixable problems
(no ride, no gloves, unsure where to go) never reach the organizer.

## What it does

| For | What |
|---|---|
| Volunteers | Sign up from a link with a name, an area and one tap (everything else is optional and folded away; no account) · add the drive to Google or any calendar with reminders · see their squad, why they're in it, the meeting point and who's coming · confirm, ask for help or step out with no guilt · accept a role if they want one · tick off what to bring · show a personal QR pass (it moves to the top of the page on the day) · give 3-tap feedback afterwards · invite a friend into the same squad |
| Organizers | Create a drive and get a private admin link · preview squads with a reason for every placement, try another arrangement, then save · move people and suggest roles · readiness dashboard with written rules · answer help requests (with suggested replies such as a same-area ride) · approve recovery suggestions after dropouts · nudge people who haven't replied with one WhatsApp message that names nobody · QR or manual check-in, walk-ins, duplicate-scan protection · custom impact measures, comparison with a previous drive, feedback, CSV export · publish a public report with totals only · shared links show a preview card with the date and title |
| Judges | `/demo` creates a private, expiring copy of a drive with 23 fictional volunteers and a step-by-step guide that simulates replies, a dropout, arrivals and feedback. Any volunteer's phone view can be opened from the guide. |

## How squads are formed

Deterministic and explainable; no AI. Code: `lib/squads/form.ts`, tests: `tests/form.test.ts`.

1. Friends who signed up through each other's invite link form one unit. A group bigger than a squad is split and the organizer is told.
2. `k = round(n / size)` squads (more if squads would exceed size + 1).
3. The most experienced units anchor squads, spread across areas first.
4. Everyone else is placed greedily (biggest units first) where the squad's cost rises least.
5. Local search moves and swaps solo volunteers between squads while the total cost falls (never splitting friends).

Squad cost = 10 × (size − target)² + 40 if nobody is experienced + 6 × members outside the main area + 8 for mixed
half-day availability + 12 per ride need with no same-area ride offer − 3 × distinct skills (max 5) + 5 × first-timers
beyond half. Every volunteer gets plain-language reasons ("Signed up with Ishita", "Can get a ride with Meera from Gotri").
The same input and seed always give the same squads; "Try another arrangement" changes only the tie-breaker.

## Readiness and recovery (written rules)

`lib/rules/readiness.ts`, `lib/rules/recovery.ts`, tests in `tests/rules.test.ts`.

- **Ready**: at least 3 confirmed (or everyone in a smaller squad), a coordinator who accepted and confirmed, no open help requests.
- **Needs attention**: an open help request, no confirmed coordinator, or fewer than 3 confirmed. Open optional roles are a note only.
- **At risk**: fewer than 3 still coming, or under half confirmed within 24 hours of the start.
- **Recovery suggestions** (never applied without approval): ask the most experienced member to coordinate; move a solo volunteer from the largest squad (preferring the same area) into a squad that fell below 3; merge squads if no one can move; move a volunteer who needs a ride into the squad of a same-area driver; place late sign-ups without reshuffling anyone.

## Architecture

- Next.js 16 (App Router, server actions), React 19, TypeScript, plain CSS. Vercel Hobby, region `bom1`.
- Supabase Postgres (Mumbai). **The app never holds a service-role key.** Every table has row-level security on and no
  policies; the anonymous role can only execute a fixed list of `SECURITY DEFINER` functions (`supabase/migrations/0002_rpc.sql`),
  each of which checks a capability token before reading or writing anything.
- Capability links instead of accounts: 32 random bytes per organizer and per volunteer, stored only as SHA-256 hashes.
  The organizer's link is exchanged for an `httpOnly` cookie and removed from the address bar. `Referrer-Policy: no-referrer`
  stops tokens leaking to other sites.
- Check-in: each volunteer's QR encodes a unique 10-character code. Only a browser holding that drive's admin cookie can
  check it in; a primary key on `checkins.volunteer_id` makes duplicate scans impossible ("Already checked in at 7:42").
- Demo isolation: demo drives are flagged `is_demo`, expire after 24 hours, carry a banner on every page and are the only
  drives the simulation functions will touch.
- Privacy: squad-mates see first name + initial, area, experience and whether someone is coming. Contacts are visible
  only to the organizer, or between two squad-mates who both opted in. Public reports show totals only.
- Cost: ₹0. Supabase free tier, Vercel Hobby, no paid APIs, no AI calls, no SMS (WhatsApp share links instead).

## Run locally

```bash
npm install
cp .env.example .env.local   # SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY
npm test                      # 30 unit tests: squads, readiness, recovery, calendar
npm run dev
```

Apply `supabase/migrations/*.sql` in order to a fresh Supabase project.

## Pre-existing work and reuse (disclosure)

Turnout is a new project started on 28 November 2026, during the hackathon period, in its own repository, database
and deployment. No code was copied from earlier projects. Ideas and patterns carried over from my earlier project
The First Brick (a student community site I built as Tech Head):

- a server-only database client and keeping secrets off the browser,
- a honeypot field plus a minimum fill time on public forms,
- design tokens in CSS custom properties.

Open-source libraries: Next.js, React, @supabase/supabase-js, lucide-react (icons), qrcode, Fontsource (Archivo, Caveat).
Statistic: PheedLoop Event Data Lab Report #05 (2026).

## AI use (disclosure)

Built with an AI coding assistant (Claude, by Anthropic). AI helped with research, the design spec,
code, tests and copy. I chose the problem from my own volunteering experience, made the product decisions, reviewed the
code and can explain every part of it. The product itself uses no AI.
