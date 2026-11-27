"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { AVAILABILITY_LABELS, EXPERIENCE_LABELS, NEED_LABELS, SKILL_LABELS, type AdminState } from "@/lib/types";

export default function PeopleTab({ s }: { slug: string; s: AdminState }) {
  const [q, setQ] = useState("");
  const squadName = (id: string | null) => s.squads.find((x) => x.id === id)?.name ?? "";
  const checked = new Set(s.checkins.map((c) => c.volunteer_id));
  const rows = useMemo(() => s.volunteers.filter((v) => !q || `${v.name} ${v.area} ${squadName(v.squad_id)}`.toLowerCase().includes(q.toLowerCase())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, s]);
  const status = (v: AdminState["volunteers"][number]) => checked.has(v.id) ? "Checked in" : v.status === "confirmed" ? "Confirmed" : v.status === "cancelled" ? "Stepped out" : "No reply";

  function csv() {
    const head = ["Name", "Contact", "Area", "Experience", "Availability", "Skills", "Needs", "Note", "Status", "Squad", "Reason if out"];
    const lines = s.volunteers.map((v) => [v.name, v.contact, v.area, EXPERIENCE_LABELS[v.experience], AVAILABILITY_LABELS[v.availability],
      v.skills.map((k) => SKILL_LABELS[k] ?? k).join("; "), v.needs.map((k) => NEED_LABELS[k] ?? k).join("; "), v.needs_note, status(v), squadName(v.squad_id), v.cancel_reason]);
    const text = [head, ...lines].map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = `${s.drive.slug}-volunteers.csv`;
    a.click();
  }

  return (
    <>
      <div className="spread">
        <input className="input" style={{ maxWidth: 320 }} placeholder="Search name, area or squad" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search volunteers" />
        <button className="btn btn-ghost btn-sm" onClick={csv}><Download size={14} /> Download CSV</button>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Area</th><th>Experience</th><th>Skills</th><th>Needs</th><th>Status</th><th>Squad</th><th>Contact</th></tr></thead>
          <tbody>
            {rows.map((v) => (
              <tr key={v.id}>
                <td><strong>{v.name}</strong>{v.is_walkin && <span className="pill" style={{ marginLeft: 6 }}>Walk-in</span>}</td>
                <td>{v.area}<br /><small className="muted">{AVAILABILITY_LABELS[v.availability]}</small></td>
                <td>{EXPERIENCE_LABELS[v.experience]}</td>
                <td className="small">{v.skills.map((k) => SKILL_LABELS[k] ?? k).join(", ")}{v.offers_ride && <><br />Can give a ride</>}</td>
                <td className="small">{v.needs.map((k) => NEED_LABELS[k] ?? k).join(", ")}{v.needs_note && <><br /><span className="muted">{v.needs_note}</span></>}</td>
                <td>{status(v)}{v.cancel_reason && <><br /><small className="muted">{v.cancel_reason}</small></>}</td>
                <td>{squadName(v.squad_id)}</td>
                <td className="small">{v.contact}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={8} className="muted">No volunteers match.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
