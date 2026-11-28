import Link from "next/link";
import { rpc } from "@/lib/server/db";
import { baseUrl, getAdminToken } from "@/lib/server/session";
import type { AdminState } from "@/lib/types";
import { overview, squadReadiness, READINESS_RULES } from "@/lib/rules/readiness";
import { recoverySuggestions } from "@/lib/rules/recovery";
import { Brand, formatWhen } from "@/components/ui";
import { AutoRefresh } from "@/components/useAct";
import Board from "./Board";
import SquadsTab from "./SquadsTab";
import PeopleTab from "./PeopleTab";
import HelpTab from "./HelpTab";
import CheckinTab from "./CheckinTab";
import ImpactTab from "./ImpactTab";
import DemoBar from "./DemoBar";
import "./org.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Organizer", robots: { index: false } };

const TABS = [
  { key: "board", label: "Squads" },
  { key: "help", label: "Help" },
  { key: "checkin", label: "Check-in" },
  { key: "impact", label: "Impact" },
] as const;
type Tab = "board" | "edit" | "people" | "help" | "checkin" | "impact";

function Locked({ slug, denied }: { slug: string; denied: boolean }) {
  return (
    <div className="narrow">
      <header className="topbar"><Brand /></header>
      <div className="panel stack">
        <h2>{denied ? "That admin link didn't work" : "Open your private admin link"}</h2>
        <p className="muted">The organizer page for this drive opens from the private link you got when you created it. Open that link on this device.</p>
        <Link className="btn btn-ghost" href={`/d/${slug}`}>Go to the public sign-up page</Link>
      </div>
    </div>
  );
}

export default async function OrganizerPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string; welcome?: string; denied?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const token = await getAdminToken(slug);
  if (!token) return <Locked slug={slug} denied={sp.denied === "1"} />;
  let s: AdminState;
  try {
    s = await rpc<AdminState>("admin_state", { p_slug: slug, p_token: token });
  } catch {
    return <Locked slug={slug} denied />;
  }
  const known: Tab[] = ["board", "edit", "people", "help", "checkin", "impact"];
  const tab: Tab = known.includes(sp.tab as Tab) ? (sp.tab as Tab) : "board";
  const now = new Date();
  const ov = overview(s, now);
  const readiness = Object.fromEntries(s.squads.map((q) => [q.id, squadReadiness(s, q.id, now)]));
  const suggestions = recoverySuggestions(s);
  const base = await baseUrl();
  const when = formatWhen(s.drive.starts_at, s.drive.ends_at);
  const publicUrl = `${base}/d/${slug}`;
  const adminUrl = `${base}/o/${slug}/k/${token}`;
  const navTab = tab === "edit" || tab === "people" ? "board" : tab;

  return (
    <div className={`org ${s.drive.is_demo ? "has-demobar" : ""}`}>
      <AutoRefresh />
      <header className="org-top">
        <div className="org-wrap org-title">
          <Brand />
          <div className="org-drive">
            <strong>{s.drive.title}</strong>
            <span>{when.date}, {when.time}{s.drive.is_demo ? " (demo, made-up volunteers)" : ""}</span>
          </div>
          <a className="org-public" href={publicUrl} target="_blank" rel="noreferrer">Sign-up page</a>
        </div>
        <nav className="org-wrap org-tabs" aria-label="Organizer">
          {TABS.map((t) => (
            <Link key={t.key} href={`/o/${slug}?tab=${t.key}`} aria-current={navTab === t.key ? "page" : undefined}>
              {t.label}
              {t.key === "help" && ov.openHelp > 0 && <b>{ov.openHelp}</b>}
              {t.key === "board" && suggestions.length > 0 && <b>{suggestions.length}</b>}
            </Link>
          ))}
        </nav>
      </header>
      <main className="org-wrap org-main">
        {tab === "board" && <Board slug={slug} s={s} ov={ov} readiness={readiness} suggestions={suggestions} rules={READINESS_RULES}
          publicUrl={publicUrl} adminUrl={adminUrl} welcome={sp.welcome === "1"} />}
        {tab === "edit" && <><Link className="org-back" href={`/o/${slug}`}>Back to squads</Link><SquadsTab slug={slug} s={s} readiness={readiness} /></>}
        {tab === "people" && <><Link className="org-back" href={`/o/${slug}`}>Back to squads</Link><PeopleTab slug={slug} s={s} /></>}
        {tab === "help" && <HelpTab slug={slug} s={s} />}
        {tab === "checkin" && <CheckinTab slug={slug} s={s} />}
        {tab === "impact" && <ImpactTab slug={slug} s={s} base={base} />}
      </main>
      {s.drive.is_demo && <DemoBar slug={slug} s={s} />}
    </div>
  );
}
