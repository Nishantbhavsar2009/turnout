import Link from "next/link";
import { notFound } from "next/navigation";
import { rpc } from "@/lib/server/db";
import { Brand, DemoBanner, formatWhen } from "@/components/ui";
import type { Baseline, DrivePublic, Metric } from "@/lib/types";

export const dynamic = "force-dynamic";

type Report = {
  drive: DrivePublic & { metrics: Metric[]; metric_values: Record<string, number>; baseline: Baseline | null };
  registered: number; confirmed: number; attended: number; walkins: number; squads: number;
  team_score: number | null; come_again: number; feedback_count: number;
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  try {
    const r = await rpc<Report>("public_report", { p_slug: (await params).slug });
    return { title: `${r.drive.title}: impact`, description: `${r.attended} people showed up with ${r.drive.org_name}.` };
  } catch { return { title: "Report" }; }
}

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let r: Report;
  try { r = await rpc<Report>("public_report", { p_slug: slug }); } catch { notFound(); }
  const d = r.drive;
  const fromSignups = r.attended - r.walkins;
  const rate = r.registered ? Math.round((fromSignups / r.registered) * 100) : 0;
  const base = d.baseline && d.baseline.registered ? Math.round((d.baseline.attended / d.baseline.registered) * 100) : null;
  const metrics = d.metrics.filter((m) => d.metric_values[m.key] !== undefined);
  return (
    <>
      {d.is_demo && <DemoBanner />}
      <div className="wrap report">
        <header className="topbar"><Brand /></header>
        <section className="report-hero stack" style={{ ["--gap" as string]: "14px" }}>
          <p style={{ color: "var(--lime)", fontWeight: 600 }}>{d.org_name}, {formatWhen(d.starts_at).date}</p>
          <h1 style={{ maxWidth: "18ch" }}>{d.title}</h1>
          <div className="big">{r.attended}</div>
          <p style={{ fontSize: "1.15rem" }}>people showed up{r.squads ? `, in ${r.squads} squads` : ""}. {rate}% of the {r.registered} who signed up came{r.walkins ? `, plus ${r.walkins} walk-in${r.walkins > 1 ? "s" : ""}` : ""}.</p>
          {base !== null && (
            <div className="compare">
              <div className="spread small"><span>This drive, with squads</span><span>{rate}%</span></div>
              <div className="bar"><i style={{ width: `${rate}%` }} /></div>
              <div className="spread small"><span>{d.baseline!.label || "Previous drive"} (entered by organizer)</span><span>{base}%</span></div>
              <div className="bar base"><i style={{ width: `${base}%` }} /></div>
            </div>
          )}
        </section>
        <div className="stats" style={{ marginTop: 20 }}>
          {metrics.map((m) => <div className="stat" key={m.key}><b>{d.metric_values[m.key]}{m.unit ? ` ${m.unit}` : ""}</b><span>{m.label}</span></div>)}
          {r.team_score !== null && <div className="stat"><b>{r.team_score}/5</b><span>Felt part of a team ({r.feedback_count} replies)</span></div>}
          {r.feedback_count > 0 && <div className="stat"><b>{r.come_again}</b><span>Said they&rsquo;d come again</span></div>}
        </div>
        <p className="small muted" style={{ marginTop: 24 }}>Numbers come from check-ins at the drive and feedback from volunteers. No names are shown. <Link href="/">Made with Turnout.</Link></p>
      </div>
    </>
  );
}
