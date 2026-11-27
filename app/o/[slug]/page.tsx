import Link from "next/link";
import { LayoutDashboard, Users, UsersRound, LifeBuoy, ScanLine, BarChart3, ExternalLink } from "lucide-react";
import { rpc } from "@/lib/server/db";
import { baseUrl, getAdminToken } from "@/lib/server/session";
import type { AdminState } from "@/lib/types";
import { overview, squadReadiness, READINESS_RULES } from "@/lib/rules/readiness";
import { recoverySuggestions } from "@/lib/rules/recovery";
import { Brand, DemoBanner, formatWhen } from "@/components/ui";
import { AutoRefresh } from "@/components/useAct";
import Overview from "./Overview";
import SquadsTab from "./SquadsTab";
import PeopleTab from "./PeopleTab";
import HelpTab from "./HelpTab";
import CheckinTab from "./CheckinTab";
import ImpactTab from "./ImpactTab";
import DemoTour from "./DemoTour";

export const dynamic = "force-dynamic";
export const metadata = { title: "Organizer", robots: { index: false } };

const TABS = [
  { key: "overview", label: "Readiness", icon: LayoutDashboard },
  { key: "squads", label: "Squads", icon: UsersRound },
  { key: "people", label: "People", icon: Users },
  { key: "help", label: "Help requests", icon: LifeBuoy },
  { key: "checkin", label: "Check-in", icon: ScanLine },
  { key: "impact", label: "Impact", icon: BarChart3 },
] as const;
type Tab = (typeof TABS)[number]["key"];

function Locked({ slug, denied }: { slug: string; denied: boolean }) {
  return (
    <div className="narrow">
      <header className="topbar"><Brand /></header>
      <div className="panel stack">
        <h2>{denied ? "That admin link didn't work" : "Open your private admin link"}</h2>
        <p className="muted">The organizer dashboard for this drive opens from the private link you got when you created it. Open that link on this device.</p>
        <Link className="btn btn-ghost" href={`/d/${slug}`}>Go to the public sign-up page</Link>
      </div>
    </div>
  );
}

export default async function OrganizerPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string; welcome?: string; denied?: string; tour?: string }>;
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
  const tab: Tab = (TABS.find((t) => t.key === sp.tab)?.key ?? "overview") as Tab;
  const now = new Date();
  const ov = overview(s, now);
  const readiness = Object.fromEntries(s.squads.map((q) => [q.id, squadReadiness(s, q.id, now)]));
  const suggestions = recoverySuggestions(s);
  const base = await baseUrl();
  const when = formatWhen(s.drive.starts_at, s.drive.ends_at);
  const publicUrl = `${base}/d/${slug}`;
  const adminUrl = `${base}/o/${slug}/k/${token}`;
  const counts: Partial<Record<Tab, { n: number; hot?: boolean }>> = {
    overview: suggestions.length ? { n: suggestions.length, hot: true } : undefined,
    squads: { n: s.squads.length },
    people: { n: ov.registered },
    help: ov.openHelp ? { n: ov.openHelp, hot: true } : undefined,
    checkin: s.checkins.length ? { n: s.checkins.length } : undefined,
  };

  return (
    <>
      {s.drive.is_demo && <DemoBanner />}
      <AutoRefresh />
      <div className="app">
        <nav className="side" aria-label="Organizer">
          <Brand />
          <div className="drive-name"><strong>{s.drive.title}</strong><small>{when.date.split(",").slice(0, 2).join(",")}</small></div>
          {TABS.map((t) => (
            <Link key={t.key} href={`/o/${slug}?tab=${t.key}`} className="navlink" aria-current={tab === t.key ? "page" : undefined}>
              <t.icon size={16} /> {t.label}
              {counts[t.key] && <span className={`count ${counts[t.key]!.hot ? "hot" : ""}`}>{counts[t.key]!.n}</span>}
            </Link>
          ))}
          <div className="foot">
            <a className="navlink" href={publicUrl} target="_blank" rel="noreferrer" style={{ padding: "6px 0" }}><ExternalLink size={14} /> Public sign-up page</a>
          </div>
        </nav>
        <div className="main">
          <div className="main-head spread">
            <div>
              <h2 style={{ fontSize: "1.4rem" }}>{TABS.find((t) => t.key === tab)!.label}</h2>
              <p className="small muted">{s.drive.org_name}, {when.date} {when.time}</p>
            </div>
            <span className="live"><span className="dot" /> Live</span>
          </div>
          <div className="main-body stack" style={{ ["--gap" as string]: "20px" }}>
            {s.drive.is_demo && <DemoTour slug={slug} s={s} />}
            {tab === "overview" && <Overview slug={slug} s={s} ov={ov} readiness={readiness} suggestions={suggestions} rules={READINESS_RULES}
              publicUrl={publicUrl} adminUrl={adminUrl} welcome={sp.welcome === "1"} />}
            {tab === "squads" && <SquadsTab slug={slug} s={s} readiness={readiness} />}
            {tab === "people" && <PeopleTab slug={slug} s={s} />}
            {tab === "help" && <HelpTab slug={slug} s={s} />}
            {tab === "checkin" && <CheckinTab slug={slug} s={s} />}
            {tab === "impact" && <ImpactTab slug={slug} s={s} base={base} />}
          </div>
        </div>
      </div>
    </>
  );
}
