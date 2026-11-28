import { rpc } from "@/lib/server/db";
import { driveImage, siteImage, OG_SIZE } from "@/lib/server/og";
import type { DrivePublic } from "@/lib/types";

export const alt = "A volunteer drive on Turnout";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let d: DrivePublic | null = null;
  try {
    d = await rpc<DrivePublic>("public_drive", { p_slug: slug, p_group: null });
  } catch {
    return siteImage();
  }
  const start = new Date(d.starts_at);
  const f = (o: Intl.DateTimeFormatOptions) => start.toLocaleString("en-IN", { ...o, timeZone: "Asia/Kolkata" });
  return driveImage({
    day: f({ day: "numeric" }),
    month: f({ month: "long" }),
    weekdayTime: `${f({ weekday: "long" })}, ${f({ hour: "numeric", minute: "2-digit" })}`,
    title: d.title,
    org: d.org_name,
    signedUp: d.signed_up,
    squadSize: d.squad_size,
    demo: d.is_demo,
  });
}
