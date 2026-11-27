import "server-only";
import { cookies, headers } from "next/headers";

const ADMIN_PREFIX = "to_admin_";
const VOL_PREFIX = "to_me_";
const OPTS = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 60 };

const safe = (slug: string) => slug.replace(/[^a-z0-9-]/g, "");

export async function setAdminToken(slug: string, token: string) {
  (await cookies()).set(ADMIN_PREFIX + safe(slug), token, OPTS);
}
export async function getAdminToken(slug: string): Promise<string | null> {
  return (await cookies()).get(ADMIN_PREFIX + safe(slug))?.value ?? null;
}
export async function allAdminTokens(): Promise<string[]> {
  return (await cookies()).getAll().filter((c) => c.name.startsWith(ADMIN_PREFIX)).map((c) => c.value).slice(0, 20);
}
export async function setVolunteerToken(slug: string, token: string) {
  (await cookies()).set(VOL_PREFIX + safe(slug), token, OPTS);
}
export async function getVolunteerToken(slug: string): Promise<string | null> {
  return (await cookies()).get(VOL_PREFIX + safe(slug))?.value ?? null;
}

export async function baseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
