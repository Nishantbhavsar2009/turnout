"use client";

import Link from "next/link";
import { applySuggestion } from "@/app/actions";
import { ROLE_LABELS, type AdminState } from "@/lib/types";
import type { Overview as OV, SquadReadiness } from "@/lib/rules/readiness";
import type { Suggestion } from "@/lib/rules/recovery";
import { useAct } from "@/components/useAct";

const STATE_WORD = { ready: "Ready", attention: "Needs a look", risk: "At risk" } as const;

export default function Board({ slug, s, ov, readiness, suggestions, rules, publicUrl, adminUrl, welcome }: {
  slug: string; s: AdminState; ov: OV; readiness: Record<string, SquadReadiness>; suggestions: Suggestion[]; rules: string[];
  publicUrl: string; adminUrl: string; welcome: boolean;
}) {
  const { act, pending, toast, say } = useAct();
  const copy = (t: string, label: string) => { navigator.clipboard?.writeText(t); say(`${label} copied.`); };
  const checked = new Set(s.checkins.map((c) => c.volunteer_id));
  const helpIds = new Set(s.help.filter((h) => h.status === "open").map((h) => h.volunteer_id));

  const extra = [
    ov.checkedIn ? `${ov.confirmed} said they were coming` : "",
    ov.waiting ? `${ov.waiting} ${ov.waiting === 1 ? "hasn't" : "haven't"} replied yet` : "",
    ov.openHelp ? `${ov.openHelp} asked for help` : "",
    ov.cancelled ? `${ov.cancelled} stepped out` : "",
  ].filter(Boolean);

  return (
    <div className="board-page">
      {(welcome || ov.registered === 0) && !s.drive.is_demo && (
        <section className="share">
          <p><strong>Share this link</strong> in your group chat. People sign up on their phones, no account needed.</p>
          <div className="share-row">
            <code>{publicUrl}</code>
            <button className="btn btn-ghost btn-sm" onClick={() => copy(publicUrl, "Sign-up link")}>Copy</button>
            <a className="btn btn-lime btn-sm" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Join ${s.drive.title} with ${s.drive.org_name}. You'll be in a small squad from your area: ${publicUrl}`)}`}>Send on WhatsApp</a>
          </div>
          <p className="small muted">Your private admin link is the only way back in from another device. <button className="linkish" onClick={() => copy(adminUrl, "Admin link")}>Copy admin link</button></p>
        </section>
      )}

      <section className="headline">
        <h1>{ov.registered === 0 ? "No one has signed up yet."
          : ov.checkedIn > 0 ? `${ov.checkedIn} ${ov.checkedIn === 1 ? "is" : "are"} here.`
          : `${ov.confirmed} of ${ov.registered} are coming.`}</h1>
        {extra.length > 0 && <p>{extra.join(", ")}.</p>}
        {s.squads.length > 0 && ov.waiting > 0 && ov.checkedIn === 0 && new Date(s.drive.starts_at).getTime() > Date.now() && (
          <p className="small">
            <a className="linkish" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(
              `Squads are ready for ${s.drive.title}. If you signed up, open ${publicUrl} on the phone you used and tap "I'm coming" or "Can't make it", so your squad knows. Thank you!`,
            )}`}>Nudge the group on WhatsApp</a>
            <span className="muted"> One friendly message to everyone, nobody named.</span>
          </p>
        )}
      </section>

      {s.squads.length === 0 ? (
        <section className="empty">
          <p>{ov.registered < 3 ? "Squads can be formed once a few people have signed up." : "When most people have signed up, put them into squads. You'll see a preview first."}</p>
          <Link className="btn btn-primary" href={`/o/${slug}?tab=edit`}>Form squads</Link>
        </section>
      ) : (
        <>
          {suggestions.length > 0 && (
            <section className="todo">
              <h2>To sort out</h2>
              {suggestions.map((g) => (
                <div className="todo-row" key={g.id}>
                  <div><strong>{g.title}</strong><p>{g.detail}</p></div>
                  <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => act(() => applySuggestion(slug, g.id))}>Do it</button>
                </div>
              ))}
            </section>
          )}

          <section className="rosters">
            {s.squads.map((q) => {
              const r = readiness[q.id];
              const members = s.volunteers.filter((v) => v.squad_id === q.id);
              const roleOf = (id: string) => s.roles.find((ro) => ro.squad_id === q.id && ro.volunteer_id === id && ro.state === "accepted");
              const note = r.state === "ready" ? `${r.confirmed} of ${r.active} coming` : r.reasons[0];
              return (
                <article className={`roster is-${r.state}`} key={q.id}>
                  <header>
                    <h3>{q.name.replace(/^Squad /, "")}</h3>
                    <span className="state">{STATE_WORD[r.state]}</span>
                  </header>
                  <p className="roster-note">{note}</p>
                  <ol>
                    {members.map((m) => {
                      const role = roleOf(m.id);
                      const mark = checked.has(m.id) ? "here" : m.status === "cancelled" ? "out" : m.status === "confirmed" ? "yes" : "wait";
                      return (
                        <li key={m.id} className={`m-${mark}`}>
                          <span className="mark" aria-label={mark === "here" ? "checked in" : mark === "out" ? "stepped out" : mark === "yes" ? "coming" : "no reply yet"} />
                          <span className="who">{m.name}</span>
                          {role && <span className="r-role">{ROLE_LABELS[role.role_key].replace("Squad ", "")}</span>}
                          {helpIds.has(m.id) && <span className="flag">needs help</span>}
                        </li>
                      );
                    })}
                  </ol>
                  <footer>Meets near {q.meeting_point || "a spot you choose"}</footer>
                </article>
              );
            })}
          </section>

          <div className="board-links">
            <Link href={`/o/${slug}?tab=edit`}>Move people or change roles</Link>
            <Link href={`/o/${slug}?tab=people`}>Everyone as a list (CSV)</Link>
            <details>
              <summary>How &ldquo;Ready&rdquo; is decided</summary>
              <ul>{rules.map((x) => <li key={x}>{x}</li>)}</ul>
            </details>
          </div>
          <p className="legend"><span className="mark m-yes" /> coming <span className="mark m-wait" /> no reply yet <span className="mark m-here" /> checked in <span className="mark m-out" /> stepped out</p>
        </>
      )}
      {toast}
    </div>
  );
}
