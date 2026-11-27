import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { rpc } from "@/lib/server/db";
import { baseUrl } from "@/lib/server/session";
import type { VolState } from "@/lib/types";
import { Brand, DemoBanner } from "@/components/ui";
import VolunteerView from "./VolunteerView";

export const dynamic = "force-dynamic";
export const metadata = { title: "My squad", robots: { index: false } };

export default async function MePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ joined?: string }> }) {
  const { token } = await params;
  const { joined } = await searchParams;
  let s: VolState;
  try {
    s = await rpc<VolState>("vol_state", { p_token: token });
  } catch {
    notFound();
  }
  const base = await baseUrl();
  const qr = await QRCode.toString(`${base}/c/${s.me.checkin_code}`, { type: "svg", margin: 1, color: { dark: "#12261c", light: "#ffffff" } });
  return (
    <>
      {s.drive.is_demo && <DemoBanner />}
      <div className="narrow me">
        <header className="topbar"><Brand /></header>
        <VolunteerView token={token} s={s} qr={qr} base={base} joined={joined === "1"} />
      </div>
    </>
  );
}
