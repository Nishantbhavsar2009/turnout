"use client";

import { useState } from "react";
import Link from "next/link";
import { applySquads, demoSimulate, demoViewAs } from "@/app/actions";
import type { AdminState } from "@/lib/types";
import { useAct } from "@/components/useAct";

export default function DemoTour({ slug, s }: { slug: string; s: AdminState }) {
  const { act, pending, toast, say } = useAct();
  const [open, setOpen] = useState(true);
  const [pick, setPick] = useState("");
  const formed = s.squads.length > 0;
  const replied = s.volunteers.some((v) => v.status === "confirmed");
  const cancelled = s.volunteers.some((v) => v.status === "cancelled");
  const arrived = s.checkins.length > 0;
  const fb = s.feedback.length > 0;
  const people = s.volunteers.filter((v) => !v.is_walkin);

  async function viewAs() {
    if (!pick) return;
    const r = await demoViewAs(slug, pick);
    if (r.error) say(r.error, true); else window.open(r.url, "_blank", "noopener");
  }

  if (!open) return <button className="btn btn-ghost btn-sm" style={{ justifySelf: "start" }} onClick={() => setOpen(true)}>Show demo guide</button>;
  const step = (done: boolean) => (done ? "✓ " : "");

  return (
    <section className="tour stack" style={{ ["--gap" as string]: "10px" }}>
      <div className="spread"><h3>Judge&rsquo;s guide: run a whole drive in two minutes</h3><button className="btn btn-quiet btn-sm" style={{ color: "#fff" }} onClick={() => setOpen(false)}>Hide</button></div>
      <p className="small">23 fictional volunteers have signed up for a lake clean-up. You&rsquo;re the organizer. Each button simulates what real volunteers would do.</p>
      <ol className="small">
        <li>{step(formed)}<strong>Form squads.</strong> {!formed
          ? <><button className="btn btn-lime btn-sm" disabled={pending} onClick={() => act(() => applySquads(slug, 1))}>Form squads now</button> or <Link href={`/o/${slug}?tab=squads`}>preview them first</Link>.</>
          : <>Done. See why each person is where they are in <Link href={`/o/${slug}?tab=squads`}>Squads</Link>.</>}</li>
        <li>{step(replied)}<strong>Volunteers reply.</strong> Most confirm and accept roles, two ask for help. <button className="btn btn-ghost btn-sm" disabled={pending || !formed} onClick={() => act(() => demoSimulate(slug, "replies"))}>Simulate replies</button></li>
        <li>{step(cancelled)}<strong>A coordinator drops out.</strong> Watch the squad turn amber and a fix appear in Readiness. <button className="btn btn-ghost btn-sm" disabled={pending || !formed} onClick={() => act(() => demoSimulate(slug, "cancel"))}>Simulate a cancellation</button></li>
        <li><strong>See a volunteer&rsquo;s phone.</strong>{" "}
          <select className="select" style={{ width: "auto", minHeight: 32, padding: "2px 8px", fontSize: ".8rem", color: "var(--ink)" }} value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Volunteer to view as">
            <option value="">Pick someone…</option>
            {people.map((v) => <option key={v.id} value={v.id}>{v.name}{v.needs.includes("ride") ? " (needs a ride)" : v.experience === "first_time" ? " (first-timer)" : ""}</option>)}
          </select>{" "}
          <button className="btn btn-ghost btn-sm" disabled={!pick} onClick={viewAs}>Open their page</button> Confirm, ask for help, take a role.</li>
        <li>{step(!!s.help.find((h) => h.status === "resolved"))}<strong>Answer help requests</strong> in <Link href={`/o/${slug}?tab=help`}>Help requests</Link>.</li>
        <li>{step(arrived)}<strong>Drive day.</strong> <button className="btn btn-ghost btn-sm" disabled={pending || !replied} onClick={() => act(() => demoSimulate(slug, "arrivals"))}>Simulate arrivals</button> or check people in by hand in <Link href={`/o/${slug}?tab=checkin`}>Check-in</Link>.</li>
        <li>{step(fb)}<strong>Impact.</strong> <button className="btn btn-ghost btn-sm" disabled={pending || !arrived} onClick={() => act(() => demoSimulate(slug, "feedback"))}>Simulate feedback</button> then open <Link href={`/o/${slug}?tab=impact`}>Impact</Link>.</li>
      </ol>
      {toast}
    </section>
  );
}
