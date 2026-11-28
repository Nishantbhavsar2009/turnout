"use client";

import { useState } from "react";
import Link from "next/link";
import { applySquads, demoSimulate, demoViewAs, type ActionResult } from "@/app/actions";
import type { AdminState } from "@/lib/types";
import { useAct } from "@/components/useAct";

/** One line at the bottom of the demo: the next thing to try, and nothing else. */
export default function DemoBar({ slug, s }: { slug: string; s: AdminState }) {
  const { act, pending, toast, say } = useAct();
  const [pick, setPick] = useState("");
  const formed = s.squads.length > 0;
  const replied = s.volunteers.some((v) => v.status === "confirmed");
  const cancelled = s.volunteers.some((v) => v.status === "cancelled");
  const arrived = s.checkins.length > 0;
  const feedback = s.feedback.length > 0;

  type Step = { n: number; text: string; button: string; run: () => Promise<ActionResult>; after?: string };
  const steps: Step[] = [
    { n: 1, text: "23 made-up volunteers have signed up. Put them into squads.", button: "Form squads", run: () => applySquads(slug, 1) },
    { n: 2, text: "Now let the volunteers reply. Most say yes, two ask for help.", button: "Volunteers reply", run: () => demoSimulate(slug, "replies") },
    { n: 3, text: "Two people from one squad drop out. Watch what Turnout suggests.", button: "Someone drops out", run: () => demoSimulate(slug, "cancel") },
    { n: 4, text: "It's the day of the drive. People arrive and get scanned in.", button: "People arrive", run: () => demoSimulate(slug, "arrivals"), after: "checkin" },
    { n: 5, text: "Volunteers send quick feedback after the drive.", button: "Collect feedback", run: () => demoSimulate(slug, "feedback"), after: "impact" },
  ];
  const done = [formed, replied, cancelled, arrived, feedback];
  const next = steps.find((_, i) => !done[i]);

  async function viewAs() {
    if (!pick) return;
    const r = await demoViewAs(slug, pick);
    if (r.error) say(r.error, true); else window.open(r.url, "_blank", "noopener");
  }

  return (
    <div className="demobar" role="region" aria-label="Demo guide">
      <div className="org-wrap demobar-in">
        <span className="demobar-tag">Demo</span>
        {next ? (
          <>
            <span className="demobar-step">Step {next.n} of 5</span>
            <span className="demobar-text">{next.text}</span>
            <button className="btn btn-lime btn-sm" disabled={pending} onClick={() => act(next.run)}>{next.button}</button>
            {next.after && <Link className="demobar-link" href={`/o/${slug}?tab=${next.after}`}>then open {next.after === "checkin" ? "Check-in" : "Impact"}</Link>}
          </>
        ) : (
          <span className="demobar-text">That&rsquo;s a whole drive. See the results in <Link className="demobar-link" href={`/o/${slug}?tab=impact`}>Impact</Link>.</span>
        )}
        {formed && (
          <span className="demobar-phone">
            <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="See a volunteer's phone">
              <option value="">See a volunteer&rsquo;s phone…</option>
              {[...s.volunteers].filter((v) => !v.is_walkin).sort((a, b) => a.name.localeCompare(b.name)).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <button className="btn btn-ghost btn-sm" disabled={!pick} onClick={viewAs}>Open</button>
          </span>
        )}
      </div>
      {toast}
    </div>
  );
}
