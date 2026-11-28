"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, HandHelping, X, MapPin, Clock, Car, Share2, Copy, CalendarPlus } from "lucide-react";
import { buildIcs, googleCalendarUrl, type CalEvent } from "@/lib/calendar";
import { askHelp, checkItem, roleAction, sendFeedback, setStatus, type ActionResult } from "../../actions";
import { ROLE_HINTS, ROLE_LABELS, HELP_LABELS, type VolState } from "@/lib/types";
import { Avatar, formatWhen } from "@/components/ui";

export default function VolunteerView({ token, s, qr, base, joined }: { token: string; s: VolState; qr: string; base: string; joined: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<{ text: string; err?: boolean } | null>(null);
  const [sheet, setSheet] = useState<null | "help" | "cancel">(null);
  const { me, drive } = s;
  const when = formatWhen(drive.starts_at, drive.ends_at);
  const checkedIn = !!me.checked_in_at;
  const inviteUrl = `${base}/d/${drive.slug}?with=${me.group_code}`;

  function run(p: Promise<ActionResult>, ok?: string) {
    start(async () => {
      const r = await p;
      if (r?.error) setToast({ text: r.error, err: true });
      else if (ok) setToast({ text: ok });
      router.refresh();
      setTimeout(() => setToast(null), 3200);
    });
  }

  const statusLine = checkedIn
    ? `Checked in at ${new Date(me.checked_in_at!).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}. Thank you for coming.`
    : me.status === "confirmed" ? "You're confirmed. Your squad can see you're coming."
    : me.status === "cancelled" ? "You've stepped out of this one. If plans change, you can rejoin below."
    : "Let your squad know if you're coming.";

  const calEvent: CalEvent = {
    uid: `${drive.slug}-${me.id}`,
    title: s.squad ? `${drive.title} (${s.squad.name})` : drive.title,
    start: drive.starts_at,
    end: drive.ends_at,
    location: [s.squad?.meeting_point ? `Meet near ${s.squad.meeting_point}` : "", drive.location ?? ""].filter(Boolean).join(", "),
    description: `Your squad page: ${base}/me/${token}`,
  };
  function downloadIcs() {
    const blob = new Blob([buildIcs(calEvent)], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${drive.slug}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const showCal = !checkedIn && me.status !== "cancelled" && new Date(drive.starts_at).getTime() > Date.now();

  const startMs = new Date(drive.starts_at).getTime();
  const dayOf = me.status !== "cancelled" && !checkedIn && Date.now() > startMs - 4 * 3600e3 && Date.now() < startMs + 6 * 3600e3;
  const passSection = me.status !== "cancelled" && !checkedIn ? (
    <section className="stack" style={{ ["--gap" as string]: "10px" }}>
      <h3>{dayOf ? "Show this when you arrive" : "Your check-in pass"}</h3>
      <div className="qr">
        <div dangerouslySetInnerHTML={{ __html: qr }} />
        <code>{me.checkin_code}</code>
        <span className="tiny muted">Show this at the meeting point. The organizer scans it.</span>
      </div>
    </section>
  ) : null;

  const myAccepted = s.roles?.filter((r) => r.is_me && r.state === "accepted").length ?? 0;

  return (
    <div className="stack" style={{ ["--gap" as string]: "18px" }}>
      <div className="me-head">
        <p className="muted small">{drive.org_name}</p>
        <h1 style={{ fontSize: "2rem" }}>Hi {me.name.split(" ")[0]}</h1>
        <p className="muted">{drive.title}, {when.date.split(",")[0]} {when.time}</p>
      </div>

      {joined && (
        <div className="notice stack" style={{ ["--gap" as string]: "8px" }}>
          <strong>You&rsquo;re in. This is your private page.</strong>
          <p className="small">Bookmark it or keep this tab. Anyone with this link can act as you, so don&rsquo;t share it.</p>
        </div>
      )}

      {me.squad_note && <div className="notice">{me.squad_note}</div>}

      {dayOf && passSection}

      <section className="status-card" aria-live="polite">
        <div className="spread">
          <strong>{checkedIn ? "You're here" : me.status === "confirmed" ? "Coming" : me.status === "cancelled" ? "Not coming" : "Are you coming?"}</strong>
          {me.status === "confirmed" && !checkedIn && <span className="pill pill-ready"><Check size={13} /> Confirmed</span>}
        </div>
        <p className="muted small" style={{ marginTop: 4 }}>{statusLine}</p>
        {!checkedIn && (
          <div className="status-actions">
            <button className="btn btn-primary" disabled={pending || me.status === "confirmed"} onClick={() => run(setStatus(token, "confirmed"), "Confirmed. See you there.")}><Check size={16} /> I&rsquo;m coming</button>
            <button className="btn btn-ghost" disabled={pending} onClick={() => setSheet("help")}><HandHelping size={16} /> I need help</button>
            {me.status === "cancelled"
              ? <button className="btn btn-ghost" disabled={pending} onClick={() => run(setStatus(token, "registered"), "Welcome back.")}>Rejoin</button>
              : <button className="btn btn-ghost" disabled={pending} onClick={() => setSheet("cancel")}><X size={16} /> Can&rsquo;t make it</button>}
          </div>
        )}
        {showCal && (
          <div className="cal-row">
            <span className="small cal-label"><CalendarPlus size={16} aria-hidden /> Put it in your calendar so you get a reminder</span>
            <div className="cal-actions">
              <a className="btn btn-ghost btn-sm" href={googleCalendarUrl({ ...calEvent, description: `Drive page: ${base}/d/${drive.slug}` })} target="_blank" rel="noopener noreferrer">Google Calendar</a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={downloadIcs}>Apple or other calendar</button>
            </div>
          </div>
        )}
      </section>

      {s.help.length > 0 && (
        <section className="panel stack" style={{ ["--gap" as string]: "12px" }}>
          <h3>Your help requests</h3>
          {s.help.map((h) => (
            <div key={h.id} className="stack" style={{ ["--gap" as string]: "4px" }}>
              <div className="spread"><strong className="small">{HELP_LABELS[h.kind]}</strong><span className={`pill ${h.status === "open" ? "pill-attention" : "pill-ready"}`}>{h.status === "open" ? "Waiting for organizer" : "Answered"}</span></div>
              {h.note && <p className="small muted">{h.note}</p>}
              {h.reply && <p className="small" style={{ background: "var(--lime-wash)", padding: "8px 10px", borderRadius: 8 }}><strong>Organizer:</strong> {h.reply}</p>}
            </div>
          ))}
        </section>
      )}

      {checkedIn && !me.feedback_given && <FeedbackCard onSend={(t, a, n) => run(sendFeedback(token, t, a, n), "Thanks. That helps the next drive.")} pending={pending} />}

      {s.squad ? (
        <section className="squad-card">
          <span className="eyebrow">Your squad</span>
          <h2>{s.squad.name}</h2>
          {s.squad.mission && <p style={{ color: "#dbe7df" }}>{s.squad.mission}{drive.mission ? `: ${drive.mission}` : ""}</p>}
          <div className="where">
            <div><span><MapPin size={12} /> Meet near</span>{s.squad.meeting_point || drive.location || "To be shared"}</div>
            <div><span><Clock size={12} /> Time</span>{when.time}</div>
          </div>
          <div className="mates">
            {s.mates!.map((m) => (
              <div className="mate" key={m.id}>
                <Avatar name={m.short} area={m.area} areas={drive.areas} ok={m.confirmed} />
                <div className="who">
                  <strong>{m.short}{m.is_me ? " (you)" : ""}</strong>
                  <small>
                    {m.area}{m.experience === "led_before" ? ", has led a drive" : m.experience === "been_before" ? ", been before" : ", first drive"}
                    {m.offers_ride ? ", can give a ride" : ""}
                    {m.contact ? `, ${m.contact}` : ""}
                  </small>
                </div>
                {m.confirmed && <span className="pill pill-lime">Coming</span>}
              </div>
            ))}
          </div>
          {me.reasons.length > 0 && (
            <div className="why">
              <strong>Why you&rsquo;re in this squad</strong>
              <ul>{me.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          )}
        </section>
      ) : (
        <section className="panel stack">
          <h3>Your squad is on its way</h3>
          <p className="muted small">{drive.squads_formed
            ? "Squads are already set, so the organizer will add you to one that fits. Check back here to see who you're with and where to meet."
            : "The organizer forms squads closer to the day. Come back to this page to see who you're with and where to meet."}</p>
        </section>
      )}

      {s.roles && s.roles.length > 0 && me.status !== "cancelled" && (
        <section className="panel">
          <div className="section-title"><h3>Squad roles</h3><span className="tiny muted">Take one only if you want to</span></div>
          {s.roles.map((r) => (
            <div key={r.id} className={`role ${r.is_me ? "mine" : ""}`}>
              <div className="info">
                <strong>{ROLE_LABELS[r.role_key]}</strong>
                <small>{ROLE_HINTS[r.role_key]}</small>
                <small>{r.is_me ? (r.state === "accepted" ? "You took this role." : "Suggested for you. Your call.") : r.holder ? (r.state === "accepted" ? `${r.holder} has this` : `Suggested to ${r.holder}`) : "Open"}</small>
              </div>
              {r.is_me && r.state === "suggested" && <>
                <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => run(roleAction(token, r.id, "accept"), "Role accepted. Thank you.")}>Accept</button>
                <button className="btn btn-quiet btn-sm" disabled={pending} onClick={() => run(roleAction(token, r.id, "release"), "No problem. Someone else can take it.")}>No thanks</button>
              </>}
              {r.is_me && r.state === "accepted" && <button className="btn btn-quiet btn-sm" disabled={pending} onClick={() => run(roleAction(token, r.id, "release"))}>Give up</button>}
              {!r.is_me && !r.holder && myAccepted < 2 &&
                <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => run(roleAction(token, r.id, "claim"), "It's yours. Thank you.")}>I&rsquo;ll do it</button>}
            </div>
          ))}
        </section>
      )}

      {drive.checklist.length > 0 && me.status !== "cancelled" && !checkedIn && (
        <section className="panel">
          <div className="section-title"><h3>Bring along</h3>{s.squad && <span className="tiny muted">Squad count</span>}</div>
          <div className="items">
            {drive.checklist.map((it) => {
              const on = me.checked_items.includes(it);
              return (
                <label key={it} className="item">
                  <input type="checkbox" checked={on} disabled={pending} onChange={() => run(checkItem(token, it, !on))} />
                  <span>{it}</span>
                  {s.item_counts && <span className="count">{s.item_counts[it] ?? 0}/{s.mates?.length ?? 0} packed</span>}
                </label>
              );
            })}
          </div>
          {drive.checklist.length > 0 && <p className="tiny muted" style={{ marginTop: 8 }}>Missing something? Tap &ldquo;I need help&rdquo; and the organizer will sort it.</p>}
        </section>
      )}

      {!dayOf && passSection}

      {!checkedIn && (
        <section className="panel stack" style={{ ["--gap" as string]: "10px" }}>
          <h3>Bring a friend into your squad</h3>
          <p className="small muted">People who sign up with this link are placed in the same squad as you{s.group_size > 1 ? ` (${s.group_size - 1} already joined with you)` : ""}.</p>
          <div className="row">
            <a className="btn btn-lime btn-sm" href={`https://wa.me/?text=${encodeURIComponent(`Join me at ${drive.title}! We'll be in the same squad: ${inviteUrl}`)}`} target="_blank" rel="noreferrer"><Share2 size={15} /> Share on WhatsApp</a>
            <button className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(inviteUrl); setToast({ text: "Invite link copied." }); setTimeout(() => setToast(null), 2500); }}><Copy size={15} /> Copy link</button>
          </div>
        </section>
      )}

      {sheet === "help" && <HelpSheet onClose={() => setSheet(null)} pending={pending} onSend={(k, n) => { setSheet(null); run(askHelp(token, k, n), "Sent. The organizer will reply here."); }} needsRide={me.needs.includes("ride")} />}
      {sheet === "cancel" && <CancelSheet onClose={() => setSheet(null)} pending={pending} onSend={(r) => { setSheet(null); run(setStatus(token, "cancelled", r), "Thanks for letting us know."); }} />}
      {toast && <div className={`toast ${toast.err ? "err" : ""}`} role="status">{toast.text}</div>}
    </div>
  );
}

function HelpSheet({ onClose, onSend, pending, needsRide }: { onClose: () => void; onSend: (k: string, n: string) => void; pending: boolean; needsRide: boolean }) {
  const [kind, setKind] = useState(needsRide ? "ride" : "supplies");
  const [note, setNote] = useState("");
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet stack" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(e) => e.stopPropagation()} style={{ ["--gap" as string]: "16px" }}>
        <h3 id="help-title">What would help?</h3>
        <p className="small muted">Only the organizer sees this. Small problems are easy to fix early.</p>
        <div className="chips">
          {Object.entries(HELP_LABELS).map(([k, v]) => (
            <label key={k} className="chip-input"><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} /><span>{k === "ride" && <Car size={14} />}{v}</span></label>
          ))}
        </div>
        <label className="field"><span>Details</span>
          <textarea className="textarea" maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. I can get to Alkapuri circle but not the lake" />
        </label>
        <div className="row"><button className="btn btn-primary" disabled={pending} onClick={() => onSend(kind, note)}>Send to organizer</button><button className="btn btn-quiet" onClick={onClose}>Cancel</button></div>
      </div>
    </div>
  );
}

function CancelSheet({ onClose, onSend, pending }: { onClose: () => void; onSend: (r: string) => void; pending: boolean }) {
  const [reason, setReason] = useState("");
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet stack" role="dialog" aria-modal="true" aria-labelledby="cancel-title" onClick={(e) => e.stopPropagation()} style={{ ["--gap" as string]: "16px" }}>
        <h3 id="cancel-title">Can&rsquo;t make it?</h3>
        <p className="small muted">That&rsquo;s okay. Telling us early lets the organizer rebalance your squad. If something we could fix is the reason, &ldquo;I need help&rdquo; might be better.</p>
        <label className="field"><span>Reason <span className="muted small">(optional, organizer only)</span></span>
          <input className="input" maxLength={280} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. exam the next day" />
        </label>
        <div className="row"><button className="btn btn-primary" disabled={pending} onClick={() => onSend(reason)}>Step out of this drive</button><button className="btn btn-quiet" onClick={onClose}>Keep my spot</button></div>
      </div>
    </div>
  );
}

function FeedbackCard({ onSend, pending }: { onSend: (t: number, a: string, n: string) => void; pending: boolean }) {
  const [team, setTeam] = useState(0);
  const [again, setAgain] = useState("");
  const [note, setNote] = useState("");
  return (
    <section className="panel stack" style={{ ["--gap" as string]: "14px" }}>
      <h3>How did it go?</h3>
      <fieldset><legend>Did you feel part of a team?</legend>
        <div className="chips">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="chip-input"><input type="radio" checked={team === n} onChange={() => setTeam(n)} /><span>{n}</span></label>)}</div>
        <p className="tiny muted" style={{ marginTop: 6 }}>1 is not at all, 5 is very much.</p>
      </fieldset>
      <fieldset><legend>Would you come to the next one?</legend>
        <div className="chips">{[["yes", "Yes"], ["maybe", "Maybe"], ["no", "No"]].map(([k, v]) => <label key={k} className="chip-input"><input type="radio" checked={again === k} onChange={() => setAgain(k)} /><span>{v}</span></label>)}</div>
      </fieldset>
      <label className="field"><span>What would make it easier next time?</span><input className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <button className="btn btn-primary" disabled={pending || !team || !again} onClick={() => onSend(team, again, note)}>Send feedback</button>
    </section>
  );
}
