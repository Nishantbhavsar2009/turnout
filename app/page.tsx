import Link from "next/link";
import { Brand, Avatar } from "@/components/ui";
import "./landing.css";

const SHEET = [
  ["Riya Kapoor", false], ["Dev Amin", true], ["Meera Pandya", false], ["Arjun Nair", true], ["Kabir Desai", false],
  ["Sana Qureshi", true], ["Ishita Rao", false], ["Neel Joshi", true], ["Zoya Sheikh", false], ["Om Solanki", true],
  ["Tara Iyer", true], ["Parth Vyas", false],
] as const;
const AREAS = ["Gotri", "Alkapuri", "Fatehgunj", "Manjalpur"];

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
            <h1>Turn <span className="nb">sign-ups</span> into <span className="nb">show-ups.</span></h1>
            <p className="lede">
              Half the people who signed up for our lake clean-up didn&rsquo;t come. Turnout puts each volunteer in a squad of
              about five from their part of town, with a job they picked and someone who has done it before. People come for each other.
            </p>
            <div className="row">
              <Link className="btn btn-lime" href="/demo">Try the live demo</Link>
              <Link className="btn btn-ghost" href="/new">Start a real drive</Link>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>Free to use. No accounts. Volunteers join from a link on their phone.</p>
          </div>

          <div className="board" aria-label="A paper sign-up sheet where half the names are crossed out, and a Turnout squad card on top of it">
            <div className="clip" aria-hidden>
              <h4>Lake clean-up, sign-up sheet</h4>
              <ol>
                {SHEET.map(([n, gone]) => <li key={n} className={gone ? "gone" : ""}><span>{n}</span></li>)}
              </ol>
              <div className="tally">50 signed. 25 came.</div>
            </div>
            <div className="squadslip" aria-hidden>
              <small>Saturday, 7:15 am</small>
              <strong className="title">Squad Kingfisher</strong>
              {[
                ["Kabir Desai", "Alkapuri", "coordinator"],
                ["Meera Pandya", "Gotri", "driving"],
                ["Riya Kapoor", "Gotri", "first drive"],
                ["Ishita Rao", "Alkapuri", "photos"],
              ].map(([n, a, r]) => (
                <div className="line" key={n}><Avatar name={n} area={a} areas={AREAS} />{n.split(" ")[0]}<em>{r}</em></div>
              ))}
              <div className="meet">Meet at Gotri circle. Meera is giving Riya a ride.</div>
            </div>
          </div>
        </section>
      </div>

      <section className="band">
        <div className="wrap problem">
          <div className="figure" aria-label="50 signed up, 25 came"><s>50</s> 25</div>
          <div className="stack" style={{ maxWidth: 560 }}>
            <h2>Our lake clean-up had 50 sign-ups. 25 people came.</h2>
            <p className="muted">
              That was Helping Hand Society, a student group in Vadodara. It isn&rsquo;t unusual: across more than a thousand events,
              free events lose a median of about 28% of registrations, and small ones lose more. People skip when nobody would
              notice they&rsquo;re missing, and when a small problem (no ride, no gloves, not sure where to go) never gets solved.
            </p>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>One volunteer&rsquo;s week</h2>
          <p className="muted" style={{ marginTop: 8 }}>An example of what Riya sees, and what the organizer does, before a Saturday drive.</p>
          <div className="week">
            <div className="day">Monday<small>Sign-up</small></div>
            <div className="what"><span className="who">Riya taps a link in her class WhatsApp group.</span>
              <p>Name, area, first drive, &ldquo;I&rsquo;ll need a ride&rdquo;. Forty seconds, no account. She shares an invite link so Ishita lands in her squad.</p></div>
            <div className="day">Wednesday<small>Squads form</small></div>
            <div className="what"><span className="who">The organizer previews squads and saves them.</span>
              <p>Riya is in Squad Kingfisher. Her page says why: Ishita is with her, Meera lives in Gotri and offered a ride, Kabir has led a drive before.</p></div>
            <div className="day">Friday night<small>Something breaks</small></div>
            <div className="what"><span className="who">Kabir has a family function and taps &ldquo;Can&rsquo;t make it&rdquo;.</span>
              <p>Kingfisher turns amber on the dashboard. Turnout suggests asking Sana, who has been before, to coordinate. The organizer approves; Sana accepts on her phone.</p></div>
            <div className="day">Saturday 7:15<small>The drive</small></div>
            <div className="what"><span className="who">Meera picks Riya up. The organizer scans their passes at the lake.</span>
              <p>Afterwards the report shows who came, squad by squad, next to the last drive&rsquo;s numbers.</p></div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>What Turnout won&rsquo;t do</h2>
          <div className="promises">
            <p><strong>Shame anyone.</strong>There are no public no-show lists or streaks. Stepping out is one tap, and the reply is a thank-you.</p>
            <p><strong>Hand out phone numbers.</strong>Squad-mates see first names and areas. Contacts are shared only between two people who both opted in.</p>
            <p><strong>Guess with AI.</strong>Squads and readiness come from written rules, and the dashboard shows those rules next to every decision.</p>
            <p><strong>Mix demo data with real data.</strong>Demo drives are labelled on every page and deleted after a day.</p>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap spread">
          <span>Turnout. Built for the CSC Winter Sparkathon 2026 by Nishant Bhavsar.</span>
          <Link href="/demo">Try the demo</Link>
        </div>
      </footer>
    </>
  );
}
