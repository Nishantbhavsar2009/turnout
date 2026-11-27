"use client";

import { useActionState } from "react";
import { createDriveAction } from "../actions";

export default function CreateForm() {
  const [state, action, pending] = useActionState(createDriveAction, null);
  return (
    <form action={action} className="panel stack" style={{ ["--gap" as string]: "18px", marginBottom: 48 }}>
      <label className="field"><span>Drive name</span>
        <input className="input" name="title" required minLength={3} maxLength={90} placeholder="Sursagar Lake Clean-up" />
      </label>
      <label className="field"><span>Your group</span>
        <input className="input" name="org_name" required minLength={2} maxLength={80} placeholder="Helping Hand Society" />
      </label>
      <label className="field"><span>Mission</span>
        <input className="input" name="mission" maxLength={280} placeholder="Clear plastic from the lake promenade before the weekend crowd." />
        <small>One sentence. Every squad sees it.</small>
      </label>
      <div className="grid-2">
        <label className="field"><span>Date</span><input className="input" type="date" name="date" required /></label>
        <div className="grid-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <label className="field"><span>Starts</span><input className="input" type="time" name="start" required defaultValue="07:30" /></label>
          <label className="field"><span>Ends</span><input className="input" type="time" name="end" defaultValue="09:30" /></label>
        </div>
      </div>
      <label className="field"><span>Location</span>
        <input className="input" name="location" maxLength={160} placeholder="Sursagar Lake, Vadodara" />
      </label>
      <label className="field"><span>Areas volunteers come from</span>
        <input className="input" name="areas" required placeholder="Alkapuri, Fatehgunj, Gotri, Manjalpur" />
        <small>Separate with commas. Used to group neighbours and share rides. Up to 8.</small>
      </label>
      <label className="field"><span>Squad size</span>
        <select className="select" name="squad_size" defaultValue="5">
          {[3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} people</option>)}
        </select>
      </label>
      <label className="field"><span>Details for volunteers (optional)</span>
        <textarea className="textarea" name="description" maxLength={1000} placeholder="What to bring, what to expect, who to contact." />
      </label>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn btn-primary btn-block" disabled={pending}>{pending ? "Creating…" : "Create drive"}</button>
    </form>
  );
}
