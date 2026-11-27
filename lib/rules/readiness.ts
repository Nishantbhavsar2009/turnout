import type { AdminState, AdminVolunteer } from "../types.ts";

export type ReadinessState = "ready" | "attention" | "risk";
export interface SquadReadiness { state: ReadinessState; reasons: string[]; active: number; confirmed: number }

/** The rules, written out so the dashboard can show them under "Why?". */
export const READINESS_RULES = [
  "Ready: at least 3 confirmed (or everyone, in smaller squads), a coordinator who accepted and confirmed, and no open help requests.",
  "Needs attention: an open help request, no coordinator who has accepted and confirmed, or fewer than 3 confirmed.",
  "Open roles (supplies, first aid, photos) are shown as a note. They don't block a squad from being ready.",
  "At risk: fewer than 3 people still coming, or under half confirmed within 24 hours of the start.",
];

const short = (n: string) => n.split(" ")[0];

export function membersOf(s: AdminState, squadId: string): AdminVolunteer[] {
  return s.volunteers.filter((v) => v.squad_id === squadId);
}

export function squadReadiness(s: AdminState, squadId: string, now: Date): SquadReadiness {
  const members = membersOf(s, squadId);
  const active = members.filter((m) => m.status !== "cancelled");
  const confirmed = active.filter((m) => m.status === "confirmed");
  const roles = s.roles.filter((r) => r.squad_id === squadId);
  const reasons: string[] = [];
  let risk = false;
  let attention = false;

  const hoursToStart = (new Date(s.drive.starts_at).getTime() - now.getTime()) / 36e5;
  if (active.length < 3) { risk = true; reasons.push(`Only ${active.length} still coming`); }
  if (hoursToStart <= 24 && hoursToStart > -12 && confirmed.length < active.length / 2) {
    risk = true; reasons.push(`Under half confirmed (${confirmed.length}/${active.length}) with less than a day to go`);
  }

  const coord = roles.find((r) => r.role_key === "coordinator");
  const coordVol = coord?.volunteer_id ? s.volunteers.find((v) => v.id === coord.volunteer_id) : undefined;
  if (!coord || coord.state !== "accepted" || !coordVol) {
    attention = true;
    reasons.push(coordVol ? `${short(coordVol.name)} hasn't accepted the coordinator role yet` : "No coordinator yet");
  } else if (coordVol.status !== "confirmed") {
    attention = true; reasons.push(`Coordinator ${short(coordVol.name)} hasn't confirmed`);
  }
  const ids = new Set(active.map((m) => m.id));
  const help = s.help.filter((h) => h.status === "open" && ids.has(h.volunteer_id));
  if (help.length) { attention = true; reasons.push(`${help.length} open help request${help.length > 1 ? "s" : ""}`); }
  const unfilled = roles.filter((r) => r.role_key !== "coordinator" && r.state !== "accepted");
  const notes: string[] = [];
  if (unfilled.length) notes.push(`${unfilled.length} optional role${unfilled.length > 1 ? "s" : ""} still open`);
  const needConfirmed = Math.min(3, active.length);
  if (confirmed.length < needConfirmed) { attention = true; reasons.push(`${confirmed.length}/${active.length} confirmed`); }

  return { state: risk ? "risk" : attention ? "attention" : "ready", reasons: [...reasons, ...notes], active: active.length, confirmed: confirmed.length };
}

export interface Overview {
  registered: number; confirmed: number; waiting: number; cancelled: number; openHelp: number; unassigned: number;
  checkedIn: number; walkins: number; squads: Record<ReadinessState, number>; unfilledRoles: number;
}

export function overview(s: AdminState, now: Date): Overview {
  const regs = s.volunteers.filter((v) => !v.is_walkin);
  const squads = { ready: 0, attention: 0, risk: 0 };
  for (const sq of s.squads) squads[squadReadiness(s, sq.id, now).state] += 1;
  return {
    registered: regs.length,
    confirmed: regs.filter((v) => v.status === "confirmed").length,
    waiting: regs.filter((v) => v.status === "registered" || v.status === "needs_help").length,
    cancelled: regs.filter((v) => v.status === "cancelled").length,
    openHelp: s.help.filter((h) => h.status === "open").length,
    unassigned: s.squads.length ? regs.filter((v) => v.status !== "cancelled" && !v.squad_id).length : 0,
    checkedIn: s.checkins.length,
    walkins: s.volunteers.filter((v) => v.is_walkin).length,
    squads,
    unfilledRoles: s.roles.filter((r) => r.role_key !== "coordinator" && r.state !== "accepted").length,
  };
}
