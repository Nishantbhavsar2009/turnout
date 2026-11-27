import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="Turnout home">
      <span className="brand-mark" aria-hidden><span /></span>
      Turnout
    </Link>
  );
}

export function initials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p[1]?.[0] ?? "")).toUpperCase();
}

export function areaClass(area: string, areas: string[]) {
  const i = Math.max(0, areas.indexOf(area));
  return `avatar a${(i % 8) + 1}`;
}

export function Avatar({ name, area, areas, ok, title }: { name: string; area: string; areas: string[]; ok?: boolean; title?: string }) {
  return <span className={areaClass(area, areas)} data-ok={ok ? "1" : "0"} title={title} aria-hidden>{initials(name)}</span>;
}

export function DemoBanner() {
  return (
    <div className="demo-banner" role="note">
      <strong>Simulated demo data</strong>. This is not a real event, and every volunteer here is fictional.
    </div>
  );
}

export function formatWhen(iso: string, end?: string | null) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  const t = (x: Date) => x.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return { date, time: end ? `${t(d)} to ${t(new Date(end))}` : t(d) };
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
