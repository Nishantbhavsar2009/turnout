# Codex brief: independent QA pass on Turnout

Paste this into Codex with the repo open. Work on a branch `codex/qa`. Do not change the database schema, the RPC
signatures, or the squad algorithm's behaviour without writing why in `docs/CODEX-QA-REPORT.md`.

## Context
Turnout is a Next.js 16 + Supabase app for a hackathon (deadline Sun 29 Nov night IST). Read `README.md` and
`docs/superpowers/specs/2026-11-28-turnout-design.md` first. All DB access goes through `app/actions.ts` →
`lib/server/db.ts` → Postgres functions in `supabase/migrations/`. There are no accounts: organizers and volunteers use
capability links. Live site: https://turnout-nishant-bhavsars-projects-d801cb7c.vercel.app

## Tasks (in order)
1. `npm ci && npm test && npx tsc --noEmit && npm run build` must pass. Fix anything that doesn't.
2. Playwright smoke test `tests/e2e/demo.spec.ts` against the live URL (env `BASE_URL`):
   /demo → Start → "Form squads now" → Simulate replies → Simulate a cancellation → Readiness shows a suggestion → Approve →
   Simulate arrivals → Simulate feedback → Impact shows a percentage. Use role/text selectors only.
3. Mobile pass at 375×812 on `/`, `/d/<slug>`, `/me/<token>`: no horizontal scroll, tap targets ≥ 44px, nothing overlaps.
   Fix in `app/globals.css` only.
4. Accessibility: every form control has a label, visible focus, colour contrast ≥ 4.5:1 for body text. Report and fix.
5. Edge cases to try by hand and report: two tabs on the same volunteer link; sign-up after squads exist (should show
   "Place N new sign-ups"); a friend group of 7 with squad size 5; scanning a QR on a phone without the admin cookie.
6. Write `docs/CODEX-QA-REPORT.md`: what you tested, what failed, what you fixed (file + one line each).

## Don't
- Add paid services, AI APIs, analytics or trackers.
- Change copy tone (no exclamation marks, no guilt or shaming language).
- Add new dependencies without a reason in the report.
