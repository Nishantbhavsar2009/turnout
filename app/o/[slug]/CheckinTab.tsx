"use client";

import { useState } from "react";
import { ScanLine } from "lucide-react";
import { addWalkin, checkinManual, undoCheckin } from "@/app/actions";
import type { AdminState } from "@/lib/types";
import { useAct } from "@/components/useAct";
import { Avatar } from "@/components/ui";

export default function CheckinTab({ slug, s }: { slug: string; s: AdminState }) {
  const { act, pending, toast } = useAct();
  const [q, setQ] = useState("");
  const [walk, setWalk] = useState("");
  const [area, setArea] = useState(s.drive.areas[0] ?? "");
  const at = new Map(s.checkins.map((c) => [c.volunteer_id, c.at]));
  const expected = s.volunteers.filter((v) => !v.is_walkin && v.status !== "cancelled");
  const list = s.volunteers.filter((v) => !q || v.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(at.has(a.id)) - Number(at.has(b.id)) || a.name.localeCompare(b.name));
  const squadName = (id: string | null) => s.squads.find((x) => x.id === id)?.name ?? "No squad";
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

  return (
    <>
      <div className="stats">
        <div className="stat"><b>{s.checkins.length}</b><span>Checked in</span></div>
        <div className="stat"><b>{expected.filter((v) => !at.has(v.id)).length}</b><span>Still expected</span></div>
        <div className="stat"><b>{s.volunteers.filter((v) => v.is_walkin).length}</b><span>Walk-ins</span></div>
      </div>
      <section className="tour stack" style={{ ["--gap" as string]: "6px" }}>
        <h3><ScanLine size={18} /> Scanning passes</h3>
        <p className="small">Each volunteer has a personal QR on their page. Point your phone&rsquo;s camera at it and open the link. It checks them in if this phone has opened your admin link. Scanning the same pass twice shows &ldquo;already checked in&rdquo; and doesn&rsquo;t count twice.</p>
      </section>
      <div className="cols">
        <section className="list">
          <div className="list-head"><span>Everyone</span><input className="input" style={{ maxWidth: 220, minHeight: 34 }} placeholder="Find by name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find volunteer" /></div>
          {list.map((v) => (
            <div className="list-row" key={v.id}>
              <Avatar name={v.name} area={v.area} areas={s.drive.areas} ok={at.has(v.id)} />
              <div className="grow"><strong>{v.name}</strong><br /><small>{squadName(v.squad_id)}{v.status === "cancelled" ? ", had stepped out" : ""}</small></div>
              {at.has(v.id) ? (
                <>
                  <span className="pill pill-ready">In at {time(at.get(v.id)!)}</span>
                  <button className="btn btn-quiet btn-sm" disabled={pending} onClick={() => act(() => undoCheckin(slug, v.id))}>Undo</button>
                </>
              ) : (
                <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => act(() => checkinManual(slug, v.id), `${v.name.split(" ")[0]} checked in.`)}>Check in</button>
              )}
            </div>
          ))}
        </section>
        <section className="panel stack" style={{ ["--gap" as string]: "12px" }}>
          <h3>Add a walk-in</h3>
          <p className="small muted">Someone turned up without signing up? Add them so the numbers stay honest.</p>
          <input className="input" value={walk} maxLength={60} onChange={(e) => setWalk(e.target.value)} placeholder="Name" aria-label="Walk-in name" />
          <select className="select" value={area} onChange={(e) => setArea(e.target.value)} aria-label="Walk-in area">{s.drive.areas.map((a) => <option key={a}>{a}</option>)}</select>
          <button className="btn btn-primary" disabled={pending || !walk.trim()} onClick={() => { act(() => addWalkin(slug, walk, area)); setWalk(""); }}>Add and check in</button>
        </section>
      </div>
      {toast}
    </>
  );
}
