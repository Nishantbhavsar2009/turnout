# Devpost submission (copy-paste ready)

Each heading below matches a Devpost field. Paste the text under it.
Only the lines marked **TODO** need you. Leave them out rather than guess.

---

## Project name
Turnout

## Elevator pitch (tagline, 200 characters max)
Turn sign-ups into show-ups. Turnout puts volunteers into small neighbourhood squads with an experienced anchor, so people know who they're going with and someone notices if they don't come.

## Links
- Live site: https://turnout-taupe.vercel.app
- Try it in 2 minutes (no account): https://turnout-taupe.vercel.app/demo
- Code: https://github.com/Nishantbhavsar2009/turnout
- Video: **TODO** (YouTube or Vimeo link, if you make one)

---

## Inspiration
Helping Hand Society, the student volunteering group I co-founded in Vadodara, ran a lake clean-up. More than 50 people signed up. About 25 came.

**TODO (optional):** one or two real reasons people gave you for not coming. Only add this if you actually heard them.

This isn't unusual. Across 1,070+ events, free events lose a median of about 28% of registrations, and small events lose about 32% (PheedLoop Event Data Lab, 2026). A sign-up form collects names, but nothing connects those people to each other before the day. If you don't know anyone going, skipping costs nothing.

## What it does
Turnout turns a list of names into small squads of about five people from the same part of town.

- **Joining takes seconds.** A name, an area and one tap. Timing, skills, ride needs and contact details are optional and folded away. Shared links show a preview card with the date and title, so they look trustworthy in a WhatsApp group.
- **Squads with reasons.** Every squad gets someone who has done a drive before and a meeting point near home. Friends who signed up together stay together. Each volunteer sees who they're with and why, in one plain sentence.
- **Roles you can say no to.** Coordinator, supplies, first aid and photos are requests. Volunteers accept them on their own page.
- **No-guilt replies.** Before the day, volunteers tap "I'm coming", "I need help" (a ride, supplies, a quieter task) or "I can't make it". Stepping out is one tap, with no public no-show list. Volunteers can add the drive to their calendar with reminders, and on the day their QR pass moves to the top of the page.
- **One honest dashboard.** The organizer sees "20 of 23 are coming" and which squads are Ready, Need a look or At risk. Every status comes from written rules, not predictions.
- **Fixes, with approval.** When someone drops out, Turnout suggests a fix: ask an experienced member to coordinate, move a solo volunteer in from a bigger squad, or pair someone who needs a ride with a driver nearby. Nothing changes until the organizer taps "Do it". To chase replies, the organizer sends one WhatsApp nudge to the whole group that names nobody.
- **QR check-in.** Each volunteer has a personal QR pass. The organizer scans it with a phone camera, and a second scan is caught.
- **Impact report.** Totals only, never names. Demo numbers are always labelled as made up.

Judges can try the whole flow at /demo: 23 fictional volunteers and a five-step guide (form squads, replies, a dropout, arrivals, feedback). Each demo is separate from real data and deletes itself after 24 hours.

## How we built it
- Next.js 16 and React 19 on Vercel, with Supabase Postgres in Mumbai.
- **No accounts.** Organizers and volunteers get private links built from 32 random bytes. The database stores only their hashes.
- **The website never holds a database master key.** Every read and write goes through a Postgres function that checks the caller's link first. The tables themselves are closed to everyone else.
- **Squad formation is deterministic and explainable.** Experienced volunteers anchor the squads. Everyone else is placed by a cost function covering squad size, experience, neighbourhood, half-day availability, ride needs and skill mix. A local search then improves the result without ever splitting friend groups. The same input always gives the same squads, and every placement comes with a reason.
- 30 unit tests cover squad formation, readiness, recovery and the calendar file.
- **₹0 to run.** Free tiers only, no AI APIs, and WhatsApp share links instead of paid SMS.

## Challenges we ran into
- **Being kind and effective at once.** Helping people turn up without guilt, shaming or a public list of who didn't come.
- **Explaining an algorithm in one sentence.** For example: "You're with Meera, who lives in Gotri and offered a ride."
- **Security without logins.** Private links, checks inside the database, and demo data kept apart from real data.
- **Keeping it simple.** My first organizer screen had too much on it. I cut it down to one page: who's coming, what to sort out, and each squad's sheet.

## Accomplishments that we're proud of
- A judge can see the whole idea work in two minutes, with no sign-up.
- Every number and status on screen can be explained. Nothing is a black box.
- Duplicate check-ins and wrong links are blocked by the database itself, not just the website.

## What we learned
**TODO, in your own words.** Some prompts:
- What surprised you about why people don't show up?
- Why a simple algorithm that gives reasons can beat a smarter-looking one.
- What you learned from cutting features.

## Testing with real volunteers
**TODO:** who tested it (for example, "12 Helping Hand Society members"), what they did, what they said, and what you changed afterwards. If you couldn't test in time, delete this section rather than guess.

## What's next for Turnout
- Use it for Helping Hand Society's next drive and compare show-up rates honestly.
- Let repeat volunteers keep their squad across drives.
- WhatsApp reminders through the official API, once a group can pay for it.

## Built with
nextjs, react, typescript, supabase, postgresql, vercel, qrcode, lucide

---

## Pre-existing work (disclosure)
Turnout is a new project, started on 28 November 2026 during the hackathon, in its own repository, database and deployment. No code was copied from earlier projects.

A few ideas carried over from The First Brick, an earlier student community site where I was Tech Head:
- a server-only database client that keeps secrets off the browser,
- a honeypot field plus a minimum fill time on public forms,
- design tokens in CSS custom properties.

Open-source libraries: Next.js, React, @supabase/supabase-js, lucide-react, qrcode, and Fontsource (Archivo, Caveat).

## AI use (disclosure)
I built Turnout with an AI coding assistant (Claude, by Anthropic). AI helped with research, the design spec, code, tests and copy.

I chose the problem from my own volunteering experience. I made the product decisions and reviewed the code, and I can explain every part of it. The product itself uses no AI.
