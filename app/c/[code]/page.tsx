import Link from "next/link";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { rpc, RpcError } from "@/lib/server/db";
import { allAdminTokens } from "@/lib/server/session";
import { Brand } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Check-in", robots: { index: false } };

type R = { status: "ok" | "already"; at: string; name: string; slug: string; squad?: string };

export default async function CheckinScan({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const tokens = await allAdminTokens();
  let r: R | null = null;
  let err = "";
  if (!/^[A-Z0-9]{10}$/i.test(code)) err = "This isn't a valid Turnout pass.";
  else if (!tokens.length) err = "This is a volunteer's check-in pass. Only the drive organizer can scan it, from a phone that has opened the admin link.";
  else {
    try {
      r = await rpc<R>("admin_checkin_code", { p_code: code, p_tokens: tokens });
    } catch (e) {
      err = e instanceof RpcError && e.code === "TO_FORBIDDEN"
        ? "This pass belongs to a drive you're not the organizer of on this phone."
        : e instanceof RpcError && e.code === "TO_NOT_FOUND" ? "No volunteer has this pass." : "Check-in failed. Try again.";
    }
  }
  const time = r ? new Date(r.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "";
  return (
    <div className="narrow">
      <header className="topbar"><Brand /></header>
      <div className="panel stack" style={{ textAlign: "center", ["--gap" as string]: "12px", padding: 32 }}>
        {r ? (
          <>
            {r.status === "ok" ? <CheckCircle2 size={56} color="var(--mint)" style={{ margin: "0 auto" }} /> : <AlertCircle size={56} color="var(--amber)" style={{ margin: "0 auto" }} />}
            <h1 style={{ fontSize: "2rem" }}>{r.name}</h1>
            <p className="muted">{r.status === "ok" ? `Checked in at ${time}${r.squad ? `. ${r.squad}` : ""}.` : `Already checked in at ${time}. Not counted twice.`}</p>
            <Link className="btn btn-primary" href={`/o/${r.slug}?tab=checkin`}>Back to check-in</Link>
          </>
        ) : (
          <>
            <AlertCircle size={48} color="var(--brick)" style={{ margin: "0 auto" }} />
            <p>{err}</p>
          </>
        )}
      </div>
    </div>
  );
}
