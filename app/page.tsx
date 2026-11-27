import Link from "next/link";
import { Brand } from "@/components/ui";

const CLUSTERS = [
  { x: 24, y: 34, name: "Squad Flamingo" },
  { x: 72, y: 30, name: "Squad Kingfisher" },
  { x: 48, y: 70, name: "Squad Heron" },
];
const COLORS = ["#c8f169", "#f2d36b", "#9fd8c3", "#f0b7a1", "#c9c3f2"];

function dots() {
  const out: { x0: number; y0: number; x1: number; y1: number; c: string; d: number }[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  CLUSTERS.forEach((cl, ci) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + ci;
      out.push({
        x0: 6 + rnd() * 88, y0: 6 + rnd() * 80,
        x1: cl.x + Math.cos(a) * 9, y1: cl.y + Math.sin(a) * 10.5,
        c: COLORS[(i + ci) % COLORS.length], d: rnd() * 0.5,
      });
    }
  });
  return out;
}

export default function Home() {
  return (
    <>
      <div className="wrap">
        <header className="topbar">
          <Brand />
          <nav className="row">
            <Link className="btn btn-quiet" href="/demo">Live demo</Link>
            <Link className="btn btn-primary btn-sm" href="/new">Start a drive</Link>
          </nav>
        </header>

        <section className="hero">
          <div>
            <h1>Turn sign-ups into show-ups.</h1>
            <p className="lede">
              Volunteer drives lose a third of their sign-ups on the day. Turnout puts every volunteer into a small squad
              with a mission, a role they chose and a meeting point near home, so people come for each other.
            </p>
            <div className="row">
              <Link className="btn btn-lime" href="/demo">Try the live demo</Link>
              <Link className="btn btn-ghost" href="/new">Start a real drive</Link>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>Free. No accounts. Volunteers join from a link on their phone.</p>
          </div>
          <div className="snap" role="img" aria-label="Fifteen scattered sign-ups move into three squads of five">
            {CLUSTERS.map((c) => (
              <span key={c.name}>
                <span className="ring" style={{ left: `${c.x}%`, top: `${c.y}%` }} />
                <span className="label" style={{ left: `${c.x}%`, top: `calc(${c.y}% + 17%)` }}>{c.name}</span>
              </span>
            ))}
            {dots().map((d, i) => (
              <span key={i} className="dotp" style={{
                background: d.c, animationDelay: `${0.4 + d.d}s`,
                ["--x0" as string]: `${d.x0}%`, ["--y0" as string]: `${d.y0}%`, ["--x1" as string]: `${d.x1}%`, ["--y1" as string]: `${d.y1}%`,
                left: `${d.x1}%`, top: `${d.y1}%`,
              }} />
            ))}
            <div className="caption"><span>15 sign-ups</span><span>3 squads, each with someone who has done this before</span></div>
          </div>
        </section>
      </div>

      <section className="band">
        <div className="wrap problem">
          <div className="figure" aria-label="50 signed up, 25 came"><s>50</s> 25</div>
          <div className="stack" style={{ maxWidth: 560 }}>
            <h2>Our lake clean-up had 50 sign-ups. 25 people came.</h2>
            <p className="muted">
              That was Helping Hand Society, a student group in Vadodara. It isn't unusual: across more than a thousand events,
              free events lose a median of about 28% of registrations, and small ones lose more. People skip when nobody would
              notice they&rsquo;re missing, and when small problems (no ride, no gloves, not sure where to go) never get solved.
            </p>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>How it works</h2>
          <ol className="steps">
            <li><h3>Share one link</h3><p>Volunteers sign up in under a minute: area, timing, experience, what they&rsquo;re good at, what they need.</p></li>
            <li><h3>Squads form themselves</h3><p>Friends stay together, every squad gets someone experienced, neighbours share a meeting point and a ride. Every placement shows why.</p></li>
            <li><h3>Fix problems before the day</h3><p>Volunteers confirm, ask for help or step out with no guilt. You see which squads need attention, and get suggestions when someone drops out.</p></li>
            <li><h3>Check in and show impact</h3><p>Scan each volunteer&rsquo;s QR at the site, then share a report comparing turnout with your last drive.</p></li>
          </ol>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>Built to be fair to volunteers</h2>
          <div className="principles">
            <div><h3>No shaming</h3><p>No public no-show lists or streaks. Cancelling is one tap and a thank-you.</p></div>
            <div><h3>Private by default</h3><p>Squad-mates see first names and areas. Phone numbers are shared only between people who both opted in.</p></div>
            <div><h3>Rules you can read</h3><p>No AI predictions. Squad matching and readiness use written rules, and the dashboard shows them.</p></div>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap spread">
          <span>Turnout, built for CSC Winter Sparkathon 2026.</span>
          <span>Turnout costs nothing to run: no accounts, no paid services.</span>
        </div>
      </footer>
    </>
  );
}
