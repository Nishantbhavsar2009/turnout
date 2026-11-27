"use client";

import { useState } from "react";
import { Plus, Trash2, Share2, ExternalLink } from "lucide-react";
import { updateDrive } from "@/app/actions";
import type { AdminState, Metric } from "@/lib/types";
import { useAct } from "@/components/useAct";

export function impactNumbers(s: AdminState) {
  const regs = s.volunteers.filter((v) => !v.is_walkin);
  const attendedRegs = regs.filter((v) => s.checkins.some((c) => c.volunteer_id === v.id)).length;
  const confirmed = regs.filter((v) => v.status === "confirmed").length;
  return {
    registered: regs.length, confirmed, attended: s.checkins.length, attendedRegs,
    walkins: s.volunteers.filter((v) => v.is_walkin).length,
    rate: regs.length ? Math.round((attendedRegs / regs.length) * 100) : 0,
    confirmedRate: confirmed ? Math.round((regs.filter((v) => v.status === "confirmed" && s.checkins.some((c) => c.volunteer_id === v.id)).length / confirmed) * 100) : 0,
  };
}

export default function ImpactTab({ slug, s, base }: { slug: string; s: AdminState; base: string }) {
  const { act, pending, toast } = useAct();
  const n = impactNumbers(s);
  const d = s.drive;
  const [metrics, setMetrics] = useState<Metric[]>(d.metrics);
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(Object.entries(d.metric_values).map(([k, v]) => [k, String(v)])));
  const [bl, setBl] = useState({ label: d.baseline?.label ?? "", registered: String(d.baseline?.registered ?? ""), attended: String(d.baseline?.attended ?? "") });
  const baseRate = d.baseline && d.baseline.registered ? Math.round((d.baseline.attended / d.baseline.registered) * 100) : null;
  const fb = s.feedback;
  const avgTeam = fb.length ? (fb.reduce((a, f) => a + f.team_score, 0) / fb.length).toFixed(1) : null;
  const again = fb.filter((f) => f.come_again === "yes").length;
  const reportUrl = `${base}/r/${slug}`;

  const perSquad = s.squads.map((q) => {
    const m = s.volunteers.filter((v) => v.squad_id === q.id);
    return { name: q.name, total: m.length, came: m.filter((v) => s.checkins.some((c) => c.volunteer_id === v.id)).length };
  });

  return (
    <>
      {d.is_demo && <p className="notice small">These numbers come from simulated demo volunteers. A real drive shows only real check-ins and feedback.</p>}
      <div className="stats">
        <div className="stat"><b>{n.rate}%</b><span>Of sign-ups showed up ({n.attendedRegs}/{n.registered})</span></div>
        <div className="stat"><b>{n.confirmedRate}%</b><span>Of confirmed showed up</span></div>
        <div className="stat"><b>{n.attended}</b><span>People on the day{n.walkins ? `, ${n.walkins} walk-in` : ""}</span></div>
        {baseRate !== null && <div className="stat"><b>{baseRate}%</b><span>{d.baseline!.label || "Previous drive"}</span></div>}
        {avgTeam && <div className="stat"><b>{avgTeam}/5</b><span>Felt part of a team ({fb.length} replies)</span></div>}
      </div>

      <div className="cols">
        <div className="stack" style={{ ["--gap" as string]: "20px" }}>
          <section className="panel stack" style={{ ["--gap" as string]: "12px" }}>
            <h3>Show-up rate by squad</h3>
            {perSquad.length === 0 && <p className="muted small">Form squads to see this.</p>}
            {perSquad.map((p) => (
              <div key={p.name} className="stack" style={{ ["--gap" as string]: "4px" }}>
                <div className="spread small"><span>{p.name}</span><span className="muted">{p.came}/{p.total}</span></div>
                <div className="bar"><i style={{ width: `${p.total ? (p.came / p.total) * 100 : 0}%`, background: "var(--forest)" }} /></div>
              </div>
            ))}
          </section>

          <section className="panel stack" style={{ ["--gap" as string]: "12px" }}>
            <h3>What your drive achieved</h3>
            <p className="small muted">Add up to five things you measured, then fill in the numbers after the drive.</p>
            {metrics.map((m, i) => (
              <div key={m.key} className="row">
                <input className="input" style={{ flex: 2, minWidth: 140 }} value={m.label} maxLength={40} placeholder="e.g. Waste collected" aria-label="Metric name"
                  onChange={(e) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input className="input" style={{ flex: 1, minWidth: 80 }} value={m.unit} maxLength={12} placeholder="kg" aria-label="Unit"
                  onChange={(e) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))} />
                <input className="input" style={{ flex: 1, minWidth: 90 }} inputMode="decimal" value={values[m.key] ?? ""} placeholder="Value" aria-label={`${m.label} value`}
                  onChange={(e) => setValues({ ...values, [m.key]: e.target.value.replace(/[^0-9.]/g, "") })} />
                <button className="btn btn-quiet btn-sm" aria-label="Remove metric" onClick={() => setMetrics(metrics.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </div>
            ))}
            <div className="row">
              {metrics.length < 5 && <button className="btn btn-ghost btn-sm" onClick={() => setMetrics([...metrics, { key: `m${Date.now().toString(36)}`, label: "", unit: "" }])}><Plus size={14} /> Add a measure</button>}
              <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => act(() => updateDrive(slug, {
                metrics: metrics.filter((m) => m.label.trim()),
                metric_values: Object.fromEntries(Object.entries(values).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])),
              }))}>Save measures</button>
            </div>
          </section>

          <section className="panel stack" style={{ ["--gap" as string]: "12px" }}>
            <h3>Compare with a previous drive</h3>
            <p className="small muted">Enter real numbers from a past drive. They&rsquo;re shown as &ldquo;entered by organizer&rdquo;.</p>
            <input className="input" value={bl.label} maxLength={60} onChange={(e) => setBl({ ...bl, label: e.target.value })} placeholder="e.g. January lake clean-up" aria-label="Previous drive name" />
            <div className="grid-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <label className="field"><span>Signed up</span><input className="input" inputMode="numeric" value={bl.registered} onChange={(e) => setBl({ ...bl, registered: e.target.value.replace(/\D/g, "") })} /></label>
              <label className="field"><span>Came</span><input className="input" inputMode="numeric" value={bl.attended} onChange={(e) => setBl({ ...bl, attended: e.target.value.replace(/\D/g, "") })} /></label>
            </div>
            <button className="btn btn-primary btn-sm" style={{ justifySelf: "start" }} disabled={pending} onClick={() => act(() => updateDrive(slug, {
              baseline: bl.registered && bl.attended ? { label: bl.label, registered: Number(bl.registered), attended: Number(bl.attended) } : null,
            }))}>Save comparison</button>
          </section>
        </div>

        <div className="stack" style={{ ["--gap" as string]: "20px" }}>
          <section className="panel stack" style={{ ["--gap" as string]: "12px" }}>
            <h3>Shareable report</h3>
            <p className="small muted">A public page with totals only: no names, no contacts. Off until you publish it.</p>
            <label className="check"><input type="checkbox" checked={d.report_published} disabled={pending} onChange={(e) => act(() => updateDrive(slug, { report_published: e.target.checked }), e.target.checked ? "Report published." : "Report hidden.")} /><span>Publish the report</span></label>
            {d.report_published && (
              <div className="row">
                <a className="btn btn-ghost btn-sm" href={reportUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open report</a>
                <a className="btn btn-lime btn-sm" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${d.title}: here's what we did together. ${reportUrl}`)}`}><Share2 size={14} /> Share</a>
              </div>
            )}
          </section>
          <section className="list">
            <div className="list-head"><span>Volunteer feedback</span><span className="tiny muted">{fb.length} replies{fb.length ? `, ${again} would come again` : ""}</span></div>
            {fb.filter((f) => f.note).length === 0 && <div className="list-row"><small>Feedback appears after volunteers check in.</small></div>}
            {fb.filter((f) => f.note).map((f, i) => <div key={i} className="list-row"><div className="grow small">&ldquo;{f.note}&rdquo;</div><small>{f.team_score}/5</small></div>)}
          </section>
        </div>
      </div>
      {toast}
    </>
  );
}
