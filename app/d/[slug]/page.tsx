import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, Users, Target } from "lucide-react";
import { rpc } from "@/lib/server/db";
import { getVolunteerToken } from "@/lib/server/session";
import { Brand, DemoBanner, formatWhen } from "@/components/ui";
import type { DrivePublic } from "@/lib/types";
import SignupForm from "./SignupForm";

export const dynamic = "force-dynamic";

async function load(slug: string, group?: string) {
  try {
    return await rpc<DrivePublic>("public_drive", { p_slug: slug, p_group: group ?? null });
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const d = await load((await params).slug);
  if (!d) return { title: "Drive not found" };
  const description = `${d.org_name}. ${d.mission || "Join a small squad from your area."}`;
  return { title: d.title, description, openGraph: { title: d.title, description }, robots: d.is_demo ? { index: false } : undefined };
}

export default async function EventPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ with?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const group = sp.with && /^[a-z0-9]{8}$/.test(sp.with) ? sp.with : undefined;
  const d = await load(slug, group);
  if (!d) notFound();
  const existing = await getVolunteerToken(slug);
  const when = formatWhen(d.starts_at, d.ends_at);
  const closed = new Date(d.ends_at ?? new Date(new Date(d.starts_at).getTime() + 12 * 36e5)).getTime() < Date.now();

  return (
    <>
      {d.is_demo && <DemoBanner />}
      <div className="wrap">
        <header className="topbar"><Brand /></header>
        <div className="event">
          <aside>
            <div className="event-cover">
              <div className="cover-date" aria-hidden>
                <span className="num">{new Date(d.starts_at).toLocaleDateString("en-IN", { day: "numeric", timeZone: "Asia/Kolkata" })}</span>
                <span className="mon">{new Date(d.starts_at).toLocaleDateString("en-IN", { month: "long", timeZone: "Asia/Kolkata" })}</span>
              </div>
              <span className="org">{d.org_name}</span>
              <h2>{d.title}</h2>
            </div>
            <div className="event-meta">
              <div className="meta-row"><span className="ico"><CalendarDays size={18} /></span><div><strong>{when.date}</strong><span className="muted small">{when.time}</span></div></div>
              {d.location && <div className="meta-row"><span className="ico"><MapPin size={18} /></span><div><strong>{d.location}</strong><span className="muted small">Your squad gets a meeting point near home</span></div></div>}
              <div className="meta-row"><span className="ico"><Users size={18} /></span><div><strong>{d.signed_up} signed up</strong><span className="muted small">Squads of about {d.squad_size}</span></div></div>
            </div>
            {!existing && !closed && <a href="#join" className="btn btn-primary btn-block join-jump">Join in under a minute</a>}
          </aside>
          <main className="stack" style={{ ["--gap" as string]: "20px" }}>
            {d.mission && (
              <div className="meta-row"><span className="ico"><Target size={18} /></span><div><strong>The mission</strong><p className="muted">{d.mission}</p></div></div>
            )}
            {d.description && <p style={{ whiteSpace: "pre-line" }}>{d.description}</p>}
            {existing ? (
              <div className="panel stack">
                <h3>You&rsquo;re already in</h3>
                <p className="muted">This device already joined this drive.</p>
                <Link className="btn btn-primary" href={`/me/${existing}`}>Open my squad page</Link>
              </div>
            ) : closed ? (
              <div className="panel"><h3>Sign-ups have closed</h3><p className="muted">This drive has already happened.</p></div>
            ) : (
              <div className="signup-card" id="join">
                <header>
                  <h3>{d.group_host ? `Join ${d.group_host}'s squad` : "Join this drive"}</h3>
                  <p className="small muted">{d.group_host ? `You'll be placed in the same squad as ${d.group_host}.` : "You'll be placed in a small squad with people from near you."}</p>
                </header>
                <SignupForm slug={d.slug} areas={d.areas} group={d.group_host ? group : undefined} />
              </div>
            )}
          </main>
        </div>
      </div>
    </>
  );
}
