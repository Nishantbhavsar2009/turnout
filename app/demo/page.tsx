import { Brand } from "@/components/ui";
import StartDemo from "./StartDemo";

export const metadata = { title: "Live demo" };

export default function DemoPage() {
  return (
    <div className="narrow">
      <header className="topbar"><Brand /></header>
      <div className="stack" style={{ ["--gap" as string]: "18px", paddingBottom: 64 }}>
        <h1 style={{ fontSize: "2.4rem" }}>Run a whole drive in two minutes</h1>
        <p className="muted">
          You&rsquo;ll get your own private copy of a lake clean-up with 23 fictional volunteers. Form squads, watch replies come in,
          handle a dropout, open a volunteer&rsquo;s phone view, check people in and see the impact report.
        </p>
        <ul className="small muted" style={{ paddingLeft: 18, margin: 0 }}>
          <li>No account. Your demo is separate from everyone else&rsquo;s and is deleted after 24 hours.</li>
          <li>Every demo page carries a &ldquo;Simulated demo data&rdquo; banner. Demo numbers never mix with real drives.</li>
        </ul>
        <StartDemo />
      </div>
    </div>
  );
}
