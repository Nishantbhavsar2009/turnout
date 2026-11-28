"use client";

import { useState } from "react";
import { Shuffle, Check, Pencil } from "lucide-react";
import { applySquads, moveVolunteer, placeNew, previewSquads, suggestRole, updateSquad, type PlanPreview } from "@/app/actions";
import { EXPERIENCE_LABELS, ROLE_LABELS, type AdminState, type Squad } from "@/lib/types";
import type { SquadReadiness } from "@/lib/rules/readiness";
import { useAct } from "@/components/useAct";
import { Avatar } from "@/components/ui";

const STATE_LABEL = { ready: "Ready", attention: "Needs attention", risk: "At risk" } as const;

export default function SquadsTab({ slug, s, readiness }: { slug: string; s: AdminState; readiness: Record<string, SquadReadiness> }) {
  const { act, pending, toast, say } = useAct();
  const [preview, setPreview] = useState<PlanPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const eligible = s.volunteers.filter((v) => v.status !== "cancelled" && !v.is_walkin);
  const unassigned = s.squads.length ? eligible.filter((v) => !v.squad_id) : [];
  const hasAccepted = s.roles.some((r) => r.state === "accepted");

  async function loadPreview(seed: number) {
    setLoading(true);
    const r = await previewSquads(slug, seed);
    setLoading(false);
    if (r.error) say(r.error, true); else setPreview(r.preview!);
  }

  if (preview) {
    return (
      <>
        <section className="spread">
          <div>
            <h3>Preview: {preview.squads.length} squads from {eligible.length} volunteers</h3>
            <p className="small muted">Nothing is saved yet. Volunteers see their squad once you use it.</p>
          </div>
          <div className="row">
            <button className="btn btn-ghost" disabled={loading || pending} onClick={() => loadPreview(preview.seed + 1)}><Shuffle size={16} /> Try another arrangement</button>
            <button className="btn btn-primary" disabled={pending} onClick={() => {
              if (s.squads.length && hasAccepted && !confirm("Some volunteers already accepted roles. Re-forming resets every squad and role. Continue?")) return;
              act(async () => { const r = await applySquads(slug, preview.seed); if (!r?.error) setPreview(null); return r; });
            }}><Check size={16} /> Use these squads</button>
            <button className="btn btn-quiet" onClick={() => setPreview(null)}>Cancel</button>
          </div>
        </section>
        {preview.conflicts.map((c) => <p key={c} className="conflict" style={{ margin: 0 }}>{c}</p>)}
        <div className="squad-grid">
          {preview.squads.map((q) => (
            <div className="sq" key={q.name}>
              <div className="sq-head"><h3>{q.name}</h3><small className="muted">{q.members.length} people, meets near {q.meeting_point}</small></div>
              {q.conflicts.map((c) => <p key={c} className="conflict">{c}</p>)}
              {q.members.map((m) => (
                <div className="sq-member" key={m.id}>
                  <Avatar name={m.name} area={m.area} areas={s.drive.areas} />
                  <div className="grow">
                    <strong>{m.name}</strong>{m.role && <span className="pill" style={{ marginLeft: 6 }}>{ROLE_LABELS[m.role as keyof typeof ROLE_LABELS]}</span>}
                    <small>{m.area}, {EXPERIENCE_LABELS[m.experience as keyof typeof EXPERIENCE_LABELS].toLowerCase()}</small>
                    <ul className="reason-list">{m.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
        <HowItWorks />
        {toast}
      </>
    );
  }

  if (s.squads.length === 0) {
    return (
      <>
        <section className="panel stack">
          <h3>{eligible.length} volunteers ready to be grouped</h3>
          <p className="muted">Turnout builds squads of about {s.drive.squad_size}. You&rsquo;ll see a preview with the reason for every placement before anything is saved.</p>
          <button className="btn btn-primary" style={{ justifySelf: "start" }} disabled={loading || eligible.length === 0} onClick={() => loadPreview(s.drive.squads_seed || 1)}>
            {loading ? "Working it out…" : "Preview squads"}
          </button>
        </section>
        <HowItWorks />
        {toast}
      </>
    );
  }

  return (
    <>
      <section className="spread">
        <p className="muted small">{s.squads.length} squads. Move people with the menu next to their name. Roles are requests: volunteers accept them on their page.</p>
        <div className="row">
          {unassigned.length > 0 && <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => act(() => placeNew(slug))}>Place {unassigned.length} new sign-up{unassigned.length > 1 ? "s" : ""}</button>}
          <button className="btn btn-ghost btn-sm" disabled={loading} onClick={() => loadPreview((s.drive.squads_seed || 1) + 1)}><Shuffle size={14} /> Re-form all squads</button>
        </div>
      </section>
      {unassigned.length > 0 && (
        <section className="list">
          <div className="list-head"><span>Not in a squad yet</span></div>
          {unassigned.map((v) => (
            <div className="list-row" key={v.id}>
              <Avatar name={v.name} area={v.area} areas={s.drive.areas} />
              <div className="grow"><strong>{v.name}</strong> <small>{v.area}, {EXPERIENCE_LABELS[v.experience].toLowerCase()}</small></div>
              <MoveSelect squads={s.squads} value="" onChange={(sq) => act(() => moveVolunteer(slug, v.id, sq))} disabled={pending} />
            </div>
          ))}
        </section>
      )}
      <div className="squad-grid">
        {s.squads.map((q) => <SquadCard key={q.id} slug={slug} s={s} q={q} r={readiness[q.id]} act={act} pending={pending} />)}
      </div>
      {toast}
    </>
  );
}

function MoveSelect({ squads, value, onChange, disabled }: { squads: Squad[]; value: string; onChange: (id: string) => void; disabled: boolean }) {
  return (
    <select className="select" style={{ width: "auto", minHeight: 32, padding: "2px 8px", fontSize: ".8rem" }} value={value} disabled={disabled}
      aria-label="Move to squad" onChange={(e) => e.target.value !== value && onChange(e.target.value)}>
      {!value && <option value="">Move to…</option>}
      {squads.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
    </select>
  );
}

function SquadCard({ slug, s, q, r, act, pending }: {
  slug: string; s: AdminState; q: Squad; r: SquadReadiness; pending: boolean;
  act: (p: () => Promise<{ error?: string } | null>, ok?: string) => void;
}) {
  const [edit, setEdit] = useState(false);
  const members = s.volunteers.filter((v) => v.squad_id === q.id);
  const active = members.filter((m) => m.status !== "cancelled");
  const roles = s.roles.filter((x) => x.squad_id === q.id).sort((a, b) => ["coordinator", "supplies", "first_aid", "photos"].indexOf(a.role_key) - ["coordinator", "supplies", "first_aid", "photos"].indexOf(b.role_key));
  const roleOf = (id: string) => roles.filter((x) => x.volunteer_id === id);
  const checked = new Set(s.checkins.map((c) => c.volunteer_id));

  return (
    <div className="sq" id={q.id}>
      <div className="sq-head">
        <div className="spread">
          <h3>{q.name}</h3>
          <span className={`pill pill-${r.state}`}>{STATE_LABEL[r.state]}</span>
        </div>
        {!edit ? (
          <div className="spread"><small className="muted">{q.mission ? `${q.mission}, ` : ""}meets near {q.meeting_point || "TBD"}</small>
            <button className="btn btn-quiet btn-sm" onClick={() => setEdit(true)} aria-label={`Edit ${q.name}`}><Pencil size={13} /></button></div>
        ) : (
          <form className="stack" style={{ ["--gap" as string]: "8px", marginTop: 8 }} action={(f) => {
            act(() => updateSquad(slug, q.id, { name: String(f.get("name")), mission: String(f.get("mission")), meeting_point: String(f.get("meeting_point")) }));
            setEdit(false);
          }}>
            <input className="input" name="name" defaultValue={q.name} maxLength={40} aria-label="Squad name" />
            <input className="input" name="mission" defaultValue={q.mission} maxLength={200} placeholder="Zone or task" aria-label="Squad mission" />
            <input className="input" name="meeting_point" defaultValue={q.meeting_point} maxLength={120} placeholder="Exact meeting spot" aria-label="Meeting point" />
            <div className="row"><button className="btn btn-primary btn-sm">Save</button><button type="button" className="btn btn-quiet btn-sm" onClick={() => setEdit(false)}>Cancel</button></div>
          </form>
        )}
        {r.reasons.length > 0 && <small className="muted" style={{ display: "block", marginTop: 4 }}>{r.reasons.join(". ")}</small>}
      </div>
      {(q.conflicts as string[]).map((c) => <p key={c} className="conflict">{c}</p>)}
      <div style={{ padding: "6px 0" }}>
        {members.map((m) => (
          <div key={m.id} className={`sq-member ${m.status === "cancelled" ? "cancelled" : ""}`}>
            <Avatar name={m.name} area={m.area} areas={s.drive.areas} ok={m.status === "confirmed"} />
            <div className="grow">
              <strong>{m.name}</strong>
              {roleOf(m.id).length > 0 && <div className="sq-roles">{roleOf(m.id).map((ro) => <span key={ro.id} className={`pill ${ro.state === "accepted" ? "pill-lime" : ""}`}>{ROLE_LABELS[ro.role_key]}{ro.state === "suggested" ? " (asked)" : ""}</span>)}</div>}
              <small>{m.area}, {m.status === "cancelled" ? "stepped out" : checked.has(m.id) ? "checked in" : m.status === "confirmed" ? "confirmed" : "no reply yet"}
                {s.help.some((h) => h.volunteer_id === m.id && h.status === "open") ? ", needs help" : ""}</small>
              {m.reasons.length > 0 && <details><summary className="tiny muted" style={{ cursor: "pointer" }}>Why here</summary><ul className="reason-list">{m.reasons.map((x) => <li key={x}>{x}</li>)}</ul></details>}
            </div>
            {m.status !== "cancelled" && <MoveSelect squads={s.squads} value={q.id} onChange={(sq) => act(() => moveVolunteer(slug, m.id, sq))} disabled={pending} />}
          </div>
        ))}
      </div>
      <div className="sq-foot stack" style={{ ["--gap" as string]: "6px" }}>
        {roles.map((ro) => (
          <div key={ro.id} className="spread small">
            <span>{ROLE_LABELS[ro.role_key]}</span>
            <select className="select" style={{ width: "auto", minHeight: 30, padding: "2px 8px", fontSize: ".8rem" }} value={ro.volunteer_id ?? ""} disabled={pending}
              aria-label={`${ROLE_LABELS[ro.role_key]} for ${q.name}`} onChange={(e) => act(() => suggestRole(slug, ro.id, e.target.value))}>
              <option value="">Open</option>
              {active.map((m) => <option key={m.id} value={m.id}>{m.name.split(" ")[0]}{ro.volunteer_id === m.id ? (ro.state === "accepted" ? " (accepted)" : " (asked)") : ""}</option>)}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

function HowItWorks() {
  return (
    <details className="panel">
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>How squads are formed</summary>
      <div className="stack small muted" style={{ ["--gap" as string]: "8px", marginTop: 12, maxWidth: 680 }}>
        <p>The same sign-ups always give the same squads. &ldquo;Try another arrangement&rdquo; uses a different tie-breaker. No AI is involved.</p>
        <ol style={{ paddingLeft: 18, margin: 0, display: "grid", gap: 6 }}>
          <li>People who signed up through a friend&rsquo;s invite link stay together. A group bigger than a squad is split, and you&rsquo;re told.</li>
          <li>The most experienced volunteers are spread out first, one per squad, across different areas.</li>
          <li>Everyone else is placed where they fit best. Each squad is scored on size, having someone experienced, how many members live in the same area, mixed half-day availability, ride needs without a same-area ride, how many different skills it has, and not being mostly first-timers.</li>
          <li>Then individuals are swapped between squads whenever that improves the total score. Friend groups are never split.</li>
          <li>The most experienced member is asked to coordinate; people who listed first aid, logistics or photos are asked to take those roles. Everyone can say no.</li>
        </ol>
      </div>
    </details>
  );
}
