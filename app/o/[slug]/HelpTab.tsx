"use client";

import { useState } from "react";
import { resolveHelp } from "@/app/actions";
import { HELP_LABELS, type AdminState, type Help } from "@/lib/types";
import { useAct } from "@/components/useAct";
import { timeAgo } from "@/components/ui";

export default function HelpTab({ slug, s }: { slug: string; s: AdminState }) {
  const { act, pending, toast } = useAct();
  const open = s.help.filter((h) => h.status === "open");
  const done = s.help.filter((h) => h.status === "resolved");
  return (
    <>
      <p className="muted small">Volunteers see your reply on their page. Resolving small problems early is the biggest lever on turnout.</p>
      <section className="list">
        <div className="list-head"><span>Open ({open.length})</span></div>
        {open.length === 0 && <div className="list-row"><small>No open requests. Nice.</small></div>}
        {open.map((h) => <HelpRow key={h.id} h={h} s={s} pending={pending} onReply={(t) => act(() => resolveHelp(slug, h.id, t))} />)}
      </section>
      {done.length > 0 && (
        <section className="list">
          <div className="list-head"><span>Answered ({done.length})</span></div>
          {done.map((h) => {
            const v = s.volunteers.find((x) => x.id === h.volunteer_id);
            return (
              <div className="list-row" key={h.id}>
                <div className="grow"><strong>{v?.name}</strong> <small>{HELP_LABELS[h.kind]}</small><br /><small>{h.note}</small><br /><small><strong>You:</strong> {h.reply}</small></div>
              </div>
            );
          })}
        </section>
      )}
      {toast}
    </>
  );
}

function suggestionsFor(h: Help, s: AdminState): string[] {
  const v = s.volunteers.find((x) => x.id === h.volunteer_id);
  const out: string[] = [];
  if (h.kind === "ride" && v) {
    const driver = s.volunteers.find((d) => d.offers_ride && d.area === v.area && d.id !== v.id && d.status !== "cancelled");
    if (driver) out.push(`${driver.name.split(" ")[0]} from ${v.area} offered a ride. I've asked them to pick you up.`);
    out.push(`Meet your squad at the ${v.area} meeting point and we'll go together.`);
  }
  if (h.kind === "supplies") out.push("We'll have spare gloves and bags at the organizer desk. Just ask when you arrive.");
  if (h.kind === "timing") out.push("No problem. Come when you can and find your squad's coordinator.");
  out.push("Thanks for telling us. Sorted, see you there.");
  return out;
}

function HelpRow({ h, s, onReply, pending }: { h: Help; s: AdminState; onReply: (t: string) => void; pending: boolean }) {
  const [text, setText] = useState("");
  const v = s.volunteers.find((x) => x.id === h.volunteer_id);
  const sq = s.squads.find((q) => q.id === v?.squad_id);
  return (
    <div className="list-row" style={{ alignItems: "flex-start" }}>
      <div className="grow stack" style={{ ["--gap" as string]: "8px" }}>
        <div><strong>{v?.name}</strong> <span className="pill pill-attention">{HELP_LABELS[h.kind]}</span> <small>{sq?.name ?? "No squad"}, {v?.area}, {timeAgo(h.created_at)}</small></div>
        {h.note && <p className="small">{h.note}</p>}
        <div className="chips">{suggestionsFor(h, s).map((t) => <button key={t} className="btn btn-ghost btn-sm" style={{ whiteSpace: "normal", textAlign: "left", height: "auto", padding: "6px 10px" }} onClick={() => setText(t)}>{t}</button>)}</div>
        <div className="row">
          <input className="input" style={{ flex: 1, minWidth: 200 }} value={text} maxLength={400} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" aria-label={`Reply to ${v?.name}`} />
          <button className="btn btn-primary btn-sm" disabled={pending || !text.trim()} onClick={() => onReply(text)}>Reply and resolve</button>
        </div>
      </div>
    </div>
  );
}
