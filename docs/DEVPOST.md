# Devpost write-up (draft, edit in your own words before submitting)

Lines marked TODO need real data from testing. Don't fill them with guesses.

**Name:** Turnout
**Tagline:** Turn sign-ups into show-ups.
**Links:** live site, `/demo`, GitHub repo, 2-minute video

## Inspiration
Helping Hand Society, the student volunteering group I co-founded in Vadodara, ran a lake clean-up. More than 50 people
signed up and about 25 came. TODO: one or two real reasons people gave you for not coming (only if you actually heard them).
Free events lose a median of about 28% of registrations, and small ones lose more.
Sign-up forms collect names; nothing connects those people to each other before the day.

## What it does
Turnout turns a list of names into small squads of about five people from the same part of town. Every squad gets
someone who has done a drive before, a meeting point and a shared checklist, and volunteers can take a role if they want
one (coordinator, supplies, first aid, photos). Each volunteer sees who they're with and why they were placed there.

Before the day, volunteers can confirm, ask for help or step out with one tap. The organizer's dashboard shows which
squads are ready, which need attention and why, using written rules rather than predictions. When someone drops out,
Turnout suggests a fix that keeps friends together: ask the most experienced member to coordinate, move a solo volunteer
in from a bigger squad, or pair someone who needs a ride with a driver from their area. Nothing changes until the organizer approves.

On the day, the organizer scans each volunteer's QR pass with their phone camera (duplicate scans are caught). Afterwards
they get an impact report that compares turnout with a previous drive and shares totals, never names.

Judges can run the whole thing in two minutes at `/demo`, with 23 fictional volunteers and buttons that simulate replies,
a dropout, arrivals and feedback.

## How I built it
- Next.js 16 and React 19 on Vercel; Supabase Postgres in Mumbai.
- No accounts. Organizers and volunteers get private links (32 random bytes, stored only as hashes).
- The web server never holds a database master key. Every read and write goes through a Postgres function that checks
  the caller's token first, and the tables are locked to everything else.
- Squad formation is a deterministic, constraint-based algorithm: anchor squads with experienced volunteers, place the
  rest greedily by a cost function (size, experience, neighbourhood, half-day availability, ride needs, skill mix), then
  improve with local search that never splits friend groups. It explains every placement in plain language.
- 24 unit tests cover squad formation, readiness and recovery.
- ₹0 to run: free tiers only, no AI APIs, WhatsApp share links instead of paid SMS.

## Testing with real volunteers
TODO: who tested (e.g. "12 Helping Hand Society members"), what they did, what they said, and what you changed afterwards.

## Challenges
- Keeping it fair: easy cancellation and no public no-show lists, while still helping people turn up.
- Explaining an algorithm to a volunteer in one sentence ("You're with Meera, who lives in Gotri and offered a ride").
- Security without accounts: capability links, server-side checks inside the database, and separate demo data.

## What I learned
TODO in your own words. Suggestions to think about: designing for people who will never read instructions; why a
deterministic algorithm with reasons can be more useful than a black box; where row-level security alone wasn't enough
and functions were needed.

## What's next
Use Turnout for Helping Hand Society's next drive and compare show-up rates honestly; WhatsApp reminders through the
official API once a group can pay for it; repeat volunteers keeping their squad across drives.

## Built with
nextjs, react, typescript, supabase, postgresql, vercel, qrcode, lucide

## Pre-existing work and AI use
Copy the two disclosure sections from README.md.
