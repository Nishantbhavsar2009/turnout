"use client";

import Link from "next/link";
import { Copy, Share2, Sparkles } from "lucide-react";
import { applySuggestion } from "@/app/actions";
import type { AdminState } from "@/lib/types";
import type { Overview as OV, SquadReadiness } from "@/lib/rules/readiness";
import type { Suggestion } from "@/lib/rules/recovery";
import { useAct } from "@/components/useAct";
import { timeAgo } from "@/components/ui";

const STATE_LABEL = { ready: "Ready", attention: "Needs attention", risk: "At risk" } as const;

export default function Overview({ slug, s, ov, readiness, suggestions, rules, publicUrl, adminUrl, welcome }: {
  slug: string; s: AdminState; ov: OV; readiness: Record<string, SquadReadiness>; suggestions: Suggestion[]; rules: string[];
  publicUrl: string; adminUrl: string; welcome: boolean;
}) {
  const { act, pending, toast, say } = useAct();
  const copy = (t: string, label: string) => { navigator.clipboard?.writeText(t); say(`${label} copied.`); };
  const total = Math.max(1, ov.registered);
  const sorted = [...s.squads].sort((a, b) => {
    const o = { risk: 0, attention: 1, ready: 2 };
    return o[readiness[a.id].state] - o[readiness[b.id].state] || a.position - b.position;
  });

  return (
    <>
      {(welcome || ov.registered === 0) && !s.drive.is_demo && (
        <section className="panel stack" style={{ ["--gap" as string]: "14px", borderColor: "var(--lime-deep)" }}>
          <h3>{welcome ? "Your drive is ready. Share the sign-up link." : "Share the sign-up link"}</h3>
          <div className="row">
            <code className="pill" style={{ fontSize: ".85rem", padding: "8px 12px" }}>{publicUrl}</code>
            <button className="btn btn-ghost btn-sm" onClick={() => copy(publicUrl, "Sign-up link")}><Copy size={14} /> Copy</button>
            <a className="btn btn-lime btn-sm" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Join ${s.drive.title} with ${s.drive.org_name}. You'll be in a small squad from your area: ${publicUrl}`)}`}><Share2 size={14} /> WhatsApp</a>
          </div>
          <div className="notice small">
            <strong>Save your private admin link.</strong> It&rsquo;s the only way back into this dashboard on another device. Don&rsquo;t share it.
            <div className="row" style={{ marginTop: 8 }}><button className="btn btn-ghost btn-sm" onClick={() => copy(adminUrl, "Admin link")}><Copy size={14} /> Copy admin link</button></div>
          </div>
        </section>
      )}

      <div className="stats">
        <div className="stat"><b>{ov.registered}</b><span>Signed up</span></div>
        <div className="stat"><b>{ov.confirmed}</b><span>Confirmed</span></div>
        <div className="stat"><b>{ov.waiting}</b><span>Not replied yet</span></div>
        <div className="stat"><b>{ov.cancelled}</b><span>Stepped out</span></div>
        <div className="stat"><b style={{ color: ov.openHelp ? "var(--amber)" : undefined }}>{ov.openHelp}</b><span>Open help requests</span></div>
        {ov.checkedIn > 0 && <div className="stat"><b>{ov.checkedIn}</b><span>Checked in</span></div>}
      </div>
      <div className="bar" aria-label={`${ov.confirmed} confirmed, ${ov.waiting} waiting, ${ov.cancelled} stepped out`}>
        <i style={{ width: `${(ov.confirmed / total) * 100}%`, background: "var(--forest)" }} />
        <i style={{ width: `${(ov.waiting / total) * 100}%`, background: "var(--lime)" }} />
        <i style={{ width: `${(ov.cancelled / total) * 100}%`, background: "var(--line-2)" }} />
      </div>

      {s.squads.length === 0 ? (
        <section className="panel stack">
          <h3>{ov.registered < 3 ? "Waiting for sign-ups" : `${ov.registered} people are waiting for a squad`}</h3>
          <p className="muted">Form squads when most people have signed up. New sign-ups can be placed later without reshuffling anyone.</p>
          <Link className="btn btn-primary" href={`/o/${slug}?tab=squads`} style={{ justifySelf: "start" }}>Form squads</Link>
        </section>
      ) : (
        <div className="cols">
          <div className="stack" style={{ ["--gap" as string]: "20px" }}>
            {suggestions.length > 0 && (
              <section className="list">
                <div className="list-head"><span><Sparkles size={14} /> Suggested fixes</span><span className="tiny muted">Nothing changes until you approve</span></div>
                {suggestions.map((g) => (
                  <div className="list-row" key={g.id}>
                    <div className="grow"><strong>{g.title}</strong><br /><small>{g.detail}</small></div>
                    <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => act(() => applySuggestion(slug, g.id))}>Approve</button>
                  </div>
                ))}
              </section>
            )}
            <section className="list">
              <div className="list-head">
                <span>Squads ({ov.squads.ready} ready, {ov.squads.attention} need attention, {ov.squads.risk} at risk)</span>
                <details style={{ fontWeight: 400 }}><summary className="small" style={{ cursor: "pointer" }}>How is this decided?</summary>
                  <ul className="small muted" style={{ margin: "8px 0 0", paddingLeft: 18, maxWidth: 420 }}>{rules.map((r) => <li key={r}>{r}</li>)}</ul>
                </details>
              </div>
              {sorted.map((q) => {
                const r = readiness[q.id];
                return (
                  <div className="list-row" key={q.id}>
                    <span className={`pill pill-${r.state}`}><span className="dot" /> {STATE_LABEL[r.state]}</span>
                    <div className="grow">
                      <strong>{q.name}</strong> <small>{r.confirmed}/{r.active} confirmed, meets near {q.meeting_point || "TBD"}</small>
                      {r.reasons.length > 0 && <><br /><small>{r.reasons.join(". ")}</small></>}
                    </div>
                    <Link className="btn btn-quiet btn-sm" href={`/o/${slug}?tab=squads#${q.id}`}>Open</Link>
                  </div>
                );
              })}
            </section>
          </div>
          <section className="list">
            <div className="list-head"><span>Activity</span></div>
            {s.activity.length === 0 && <div className="list-row"><small>Nothing yet.</small></div>}
            {s.activity.slice(0, 18).map((a, i) => (
              <div className="list-row" key={i}><div className="grow small">{a.text}</div><small className="tiny">{timeAgo(a.at)}</small></div>
            ))}
          </section>
        </div>
      )}
      {toast}
    </>
  );
}
