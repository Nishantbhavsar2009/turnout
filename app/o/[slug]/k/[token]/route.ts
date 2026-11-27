import { NextResponse } from "next/server";
import { rpc } from "@/lib/server/db";
import { setAdminToken } from "@/lib/server/session";

// Private admin link: /o/<slug>/k/<token>. Verifies the token, stores it in an httpOnly cookie and
// redirects to the dashboard so the token doesn't stay in the address bar.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params;
  try {
    await rpc("admin_state", { p_slug: slug, p_token: token });
  } catch {
    return NextResponse.redirect(new URL(`/o/${slug}?denied=1`, req.url));
  }
  await setAdminToken(slug, token);
  return NextResponse.redirect(new URL(`/o/${slug}`, req.url));
}
