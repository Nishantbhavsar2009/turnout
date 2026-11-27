"use client";

import { useActionState, useState } from "react";
import { signupAction } from "../../actions";
import { NEED_LABELS, SKILL_LABELS } from "@/lib/types";

export default function SignupForm({ slug, areas, group }: { slug: string; areas: string[]; group?: string }) {
  const [state, action, pending] = useActionState(signupAction.bind(null, slug), null);
  const [t] = useState(() => Date.now());
  const [more, setMore] = useState(false);
  return (
    <form action={action} className="stack" style={{ ["--gap" as string]: "18px" }}>
      <input type="hidden" name="t" value={t} />
      {group && <input type="hidden" name="group_code" value={group} />}
      <label className="honeypot" aria-hidden>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>

      <label className="field"><span>Your name</span>
        <input className="input" name="name" required maxLength={60} autoComplete="name" placeholder="First and last name" />
      </label>

      <fieldset>
        <legend>Which area will you come from?</legend>
        <div className="chips">
          {areas.map((a, i) => (
            <label key={a} className="chip-input"><input type="radio" name="area" value={a} required defaultChecked={i === 0 && areas.length === 1} /><span>{a}</span></label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Have you done a drive like this before?</legend>
        <div className="chips">
          <label className="chip-input"><input type="radio" name="experience" value="first_time" defaultChecked /><span>No, first time</span></label>
          <label className="chip-input"><input type="radio" name="experience" value="been_before" /><span>Yes</span></label>
          <label className="chip-input"><input type="radio" name="experience" value="led_before" /><span>I&rsquo;ve led one</span></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>When can you be there?</legend>
        <div className="chips">
          <label className="chip-input"><input type="radio" name="availability" value="full" defaultChecked /><span>The whole time</span></label>
          <label className="chip-input"><input type="radio" name="availability" value="first_half" /><span>First half</span></label>
          <label className="chip-input"><input type="radio" name="availability" value="second_half" /><span>Second half</span></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Anything you&rsquo;re good at? <span className="muted small">(optional)</span></legend>
        <div className="chips">
          {Object.entries(SKILL_LABELS).map(([k, v]) => (
            <label key={k} className="chip-input"><input type="checkbox" name="skills" value={k} /><span>{v}</span></label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Would anything make it easier to come? <span className="muted small">(optional)</span></legend>
        <div className="chips">
          {Object.entries(NEED_LABELS).map(([k, v]) => (
            <label key={k} className="chip-input"><input type="checkbox" name="needs" value={k} /><span>{v}</span></label>
          ))}
        </div>
      </fieldset>

      <label className="check"><input type="checkbox" name="offers_ride" /><span>I can give someone from my area a ride</span></label>

      {!more ? (
        <button type="button" className="btn btn-quiet" style={{ justifySelf: "start", padding: 0 }} onClick={() => setMore(true)}>Add contact details or a note</button>
      ) : (
        <>
          <label className="field"><span>Phone or email <span className="muted small">(optional)</span></span>
            <input className="input" name="contact" maxLength={120} autoComplete="tel" placeholder="Only the organizer sees this" />
          </label>
          <label className="check"><input type="checkbox" name="share_contact" /><span>Also share it with my squad-mates who share theirs</span></label>
          <label className="field"><span>Note for the organizer <span className="muted small">(optional)</span></span>
            <input className="input" name="needs_note" maxLength={280} placeholder="e.g. I can only stay till 9" />
          </label>
        </>
      )}

      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn btn-primary btn-block" disabled={pending}>{pending ? "Joining…" : "Join the drive"}</button>
      <p className="tiny muted">You&rsquo;ll get a private page for your squad. Your squad sees your first name and area, nothing else unless you choose to share it.</p>
    </form>
  );
}
