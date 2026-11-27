"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { rpc, errorMessage } from "@/lib/server/db";
import { getAdminToken, setAdminToken, setVolunteerToken } from "@/lib/server/session";
import { formSquads, placeNewcomers } from "@/lib/squads/form";
import type { PlannedSquad, Vol } from "@/lib/squads/types";
import type { AdminState, AdminVolunteer } from "@/lib/types";
import { recoverySuggestions } from "@/lib/rules/recovery";

export type ActionResult = { ok?: boolean; error?: string; message?: string; data?: unknown } | null;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// ───────── organizer: create ─────────
export async function createDriveAction(_: ActionResult, f: FormData): Promise<ActionResult> {
  let slug = "";
  try {
    const date = str(f, "date"), start = str(f, "start"), end = str(f, "end");
    const tz = "+05:30";
    const areas = str(f, "areas").split(/[,\n]/).map((a) => a.trim()).filter(Boolean);
    const r = await rpc<{ slug: string; admin_token: string }>("create_drive", {
      p: {
        title: str(f, "title"), org_name: str(f, "org_name"), mission: str(f, "mission"), location: str(f, "location"),
        description: str(f, "description"), areas, squad_size: Number(str(f, "squad_size") || 5),
        starts_at: date && start ? `${date}T${start}:00${tz}` : "", ends_at: date && end ? `${date}T${end}:00${tz}` : "",
      },
    });
    await setAdminToken(r.slug, r.admin_token);
    slug = r.slug;
  } catch (e) {
    return { error: errorMessage(e) };
  }
  redirect(`/o/${slug}?welcome=1`);
}

// ───────── volunteer sign-up ─────────
export async function signupAction(slug: string, _: ActionResult, f: FormData): Promise<ActionResult> {
  if (str(f, "website")) return { error: "Something went wrong. Try again." }; // honeypot
  const started = Number(str(f, "t"));
  if (!started || Date.now() - started < 2500) return { error: "That was very fast. Take a second and press Join again." };
  let token = "";
  try {
    const r = await rpc<{ token: string }>("signup", {
      p_slug: slug,
      p: {
        name: str(f, "name"), contact: str(f, "contact"), area: str(f, "area"), availability: str(f, "availability"),
        experience: str(f, "experience"), skills: f.getAll("skills").map(String), needs: f.getAll("needs").map(String),
        needs_note: str(f, "needs_note"), offers_ride: f.get("offers_ride") === "on", share_contact: f.get("share_contact") === "on",
        group_code: str(f, "group_code"),
      },
    });
    token = r.token;
    await setVolunteerToken(slug, token);
  } catch (e) {
    return { error: errorMessage(e) };
  }
  redirect(`/me/${token}?joined=1`);
}

// ───────── volunteer actions ─────────
async function vol(token: string, fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  try {
    await rpc(fn, { p_token: token, ...args });
    revalidatePath(`/me/${token}`);
    return { ok: true };
  } catch (e) {
    return { error: errorMessage(e) };
  }
}
export async function setStatus(token: string, status: string, reason = "") { return vol(token, "vol_set_status", { p_status: status, p_reason: reason }); }
export async function askHelp(token: string, kind: string, note: string) { return vol(token, "vol_help", { p_kind: kind, p_note: note }); }
export async function roleAction(token: string, roleId: string, action: "accept" | "claim" | "release") { return vol(token, "vol_role", { p_role: roleId, p_action: action }); }
export async function checkItem(token: string, item: string, on: boolean) { return vol(token, "vol_check_item", { p_item: item, p_on: on }); }
export async function sendFeedback(token: string, team: number, again: string, note: string) {
  return vol(token, "vol_feedback", { p: { team_score: team, come_again: again, note } });
}

// ───────── organizer actions ─────────
async function admin<T = unknown>(slug: string, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const token = await getAdminToken(slug);
  if (!token) throw new Error("no-admin");
  return rpc<T>(fn, { p_slug: slug, p_token: token, ...args });
}
async function adminDo(slug: string, fn: string, args: Record<string, unknown> = {}, message?: string): Promise<ActionResult> {
  try {
    const data = await admin(slug, fn, args);
    revalidatePath(`/o/${slug}`);
    return { ok: true, message, data };
  } catch (e) {
    return { error: e instanceof Error && e.message === "no-admin" ? "Open your private admin link on this device first." : errorMessage(e) };
  }
}

export async function loadAdmin(slug: string): Promise<AdminState> {
  return admin<AdminState>(slug, "admin_state");
}

const toVol = (v: AdminVolunteer): Vol => ({
  id: v.id, name: v.name, area: v.area, availability: v.availability, experience: v.experience, skills: v.skills,
  offers_ride: v.offers_ride, needs: v.needs, group_code: v.group_code,
});
const eligible = (s: AdminState) => s.volunteers.filter((v) => v.status !== "cancelled" && !v.is_walkin);

function plan(s: AdminState, seed: number) {
  return formSquads(eligible(s).map(toVol), { size: s.drive.squad_size, seed, areas: s.drive.areas, mission: s.drive.mission });
}

export interface PlanPreview {
  seed: number;
  conflicts: string[];
  squads: { name: string; meeting_point: string; conflicts: string[]; members: { id: string; name: string; area: string; experience: string; reasons: string[]; role?: string }[] }[];
}

export async function previewSquads(slug: string, seed: number): Promise<{ error?: string; preview?: PlanPreview }> {
  try {
    const s = await loadAdmin(slug);
    const r = plan(s, seed);
    return {
      preview: {
        seed, conflicts: r.conflicts,
        squads: r.squads.map((q) => ({
          name: q.name, meeting_point: q.meeting_point, conflicts: q.conflicts,
          members: q.members.map((m) => ({
            id: m.id, name: m.name, area: m.area, experience: m.experience, reasons: q.reasons[m.id] ?? [],
            role: q.roles.find((ro) => ro.volunteer_id === m.id)?.role_key,
          })),
        })),
      },
    };
  } catch (e) {
    return { error: errorMessage(e) };
  }
}

function payload(squads: PlannedSquad[], global: string[]) {
  return squads.map((q, i) => ({
    name: q.name, mission: q.mission, meeting_point: q.meeting_point,
    conflicts: i === 0 ? [...global, ...q.conflicts] : q.conflicts,
    members: q.members.map((m) => ({ id: m.id, reasons: q.reasons[m.id] ?? [] })),
    roles: q.roles,
  }));
}

export async function applySquads(slug: string, seed: number): Promise<ActionResult> {
  try {
    const s = await loadAdmin(slug);
    const r = plan(s, seed);
    return adminDo(slug, "admin_apply_squads", { p_squads: payload(r.squads, r.conflicts), p_seed: seed }, `${r.squads.length} squads formed. Volunteers can see theirs now.`);
  } catch (e) {
    return { error: errorMessage(e) };
  }
}

function existingPlan(s: AdminState): PlannedSquad[] {
  return s.squads.map((q) => ({
    name: q.name, meeting_point: q.meeting_point, mission: q.mission, coordinator_id: q.coordinator_id, roles: [], reasons: {}, conflicts: [],
    members: s.volunteers.filter((v) => v.squad_id === q.id && v.status !== "cancelled").map(toVol),
  }));
}

async function placeMoves(slug: string, s: AdminState) {
  const newcomers = eligible(s).filter((v) => !v.squad_id).map(toVol);
  const before = existingPlan(s);
  const after = placeNewcomers(before, newcomers, { size: s.drive.squad_size, seed: s.drive.squads_seed, areas: s.drive.areas });
  const moves: { volunteer_id: string; squad_id: string; reasons: string[] }[] = [];
  after.forEach((q, i) => {
    for (const m of q.members) {
      if (!newcomers.some((n) => n.id === m.id)) continue;
      let idx = i;
      if (idx >= s.squads.length) idx = before.reduce((best, b, j) => (b.members.length < before[best].members.length ? j : best), 0);
      moves.push({ volunteer_id: m.id, squad_id: s.squads[idx].id, reasons: q.reasons[m.id] ?? [] });
    }
  });
  return moves;
}

export async function placeNew(slug: string): Promise<ActionResult> {
  try {
    const s = await loadAdmin(slug);
    const moves = await placeMoves(slug, s);
    return adminDo(slug, "admin_assign", { p_moves: moves }, `${moves.length} placed into squads.`);
  } catch (e) {
    return { error: errorMessage(e) };
  }
}

export async function applySuggestion(slug: string, id: string): Promise<ActionResult> {
  try {
    const s = await loadAdmin(slug);
    const sug = recoverySuggestions(s).find((x) => x.id === id);
    if (!sug) return { error: "That suggestion no longer applies. The dashboard has been refreshed." };
    if (sug.kind === "place") return placeNew(slug);
    if (sug.kind === "promote") return adminDo(slug, "admin_role", { p_role: sug.roleId, p_volunteer: sug.volunteerId }, "Role request sent. They'll see it on their page.");
    return adminDo(slug, "admin_assign", { p_moves: sug.moves }, "Done. The moved volunteers will see a note on their page.");
  } catch (e) {
    return { error: errorMessage(e) };
  }
}

export async function moveVolunteer(slug: string, volunteerId: string, squadId: string) {
  return adminDo(slug, "admin_assign", { p_moves: [{ volunteer_id: volunteerId, squad_id: squadId || null }] }, "Moved.");
}
export async function updateSquad(slug: string, squadId: string, patch: Record<string, string>) {
  return adminDo(slug, "admin_update_squad", { p_squad: squadId, p: patch }, "Saved.");
}
export async function suggestRole(slug: string, roleId: string, volunteerId: string) {
  return adminDo(slug, "admin_role", { p_role: roleId, p_volunteer: volunteerId || null }, volunteerId ? "Request sent." : "Role cleared.");
}
export async function resolveHelp(slug: string, helpId: string, reply: string) {
  return adminDo(slug, "admin_resolve_help", { p_help: helpId, p_reply: reply }, "Reply sent.");
}
export async function checkinManual(slug: string, volunteerId: string) { return adminDo(slug, "admin_checkin", { p_volunteer: volunteerId }); }
export async function undoCheckin(slug: string, volunteerId: string) { return adminDo(slug, "admin_undo_checkin", { p_volunteer: volunteerId }); }
export async function addWalkin(slug: string, name: string, area: string) { return adminDo(slug, "admin_walkin", { p_name: name, p_area: area }, "Walk-in added and checked in."); }
export async function updateDrive(slug: string, patch: Record<string, unknown>) { return adminDo(slug, "admin_update_drive", { p: patch }, "Saved."); }

// ───────── demo ─────────
export async function createDemo(): Promise<ActionResult> {
  let slug = "";
  try {
    const r = await rpc<{ slug: string; admin_token: string }>("demo_create");
    await setAdminToken(r.slug, r.admin_token);
    slug = r.slug;
  } catch (e) {
    return { error: errorMessage(e) };
  }
  redirect(`/o/${slug}?tour=1`);
}
export async function demoSimulate(slug: string, kind: "replies" | "cancel" | "arrivals" | "feedback") {
  const labels = { replies: "Simulated replies arrived.", cancel: "A simulated volunteer cancelled.", arrivals: "Simulated volunteers checked in.", feedback: "Simulated feedback arrived." };
  return adminDo(slug, "demo_simulate", { p_kind: kind }, labels[kind]);
}
export async function demoViewAs(slug: string, volunteerId: string): Promise<{ error?: string; url?: string }> {
  try {
    const r = await admin<{ token: string }>(slug, "demo_view_as", { p_volunteer: volunteerId });
    return { url: `/me/${r.token}` };
  } catch (e) {
    return { error: errorMessage(e) };
  }
}
