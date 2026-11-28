import { Brand } from "@/components/ui";
import StartDemo from "./StartDemo";

export const metadata = { title: "Live demo" };

const STEPS = [
  { press: "Form squads", see: "23 people become five squads of about five. “Move people or change roles” shows why each person was placed where they are." },
  { press: "Volunteers reply", see: "Most say yes and two ask for help. Squads turn Ready, or show the one thing still missing." },
  { press: "Someone drops out", see: "A coordinator and one other person step out. “To sort out” suggests a fix. Tap Do it to approve." },
  { press: "People arrive", see: "Check-ins come in as if passes were scanned." },
  { press: "Collect feedback", see: "Impact compares show-up rate with a drive without squads. Every number is labelled as made up." },
];

export default function DemoPage() {
  return (
    <div className="narrow">
      <header className="topbar"><Brand /></header>
      <div className="stack" style={{ ["--gap" as string]: "18px", paddingBottom: 64 }}>
        <h1 style={{ fontSize: "2.4rem" }}>Run a whole drive in two minutes</h1>
        <p className="muted">
          You get your own copy of a lake clean-up with 23 fictional volunteers. A bar at the bottom of the screen walks you
          through it, one button at a time. Use “See a volunteer’s phone” at any point to see what a volunteer sees.
        </p>
        <StartDemo />
        <ol className="demo-steps">
          {STEPS.map((s) => (
            <li key={s.press}><strong>{s.press}</strong><span>{s.see}</span></li>
          ))}
        </ol>
        <p className="tiny muted">
          No account. Your demo is separate from everyone else&rsquo;s and is deleted after 24 hours. Every demo page carries a
          &ldquo;Simulated demo data&rdquo; banner, and demo numbers never mix with real drives.
        </p>
      </div>
    </div>
  );
}
