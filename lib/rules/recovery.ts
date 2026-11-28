import type { AdminState, AdminVolunteer } from "../types.ts";
import { membersOf } from "./readiness.ts";

const RANK = { first_time: 0, been_before: 1, led_before: 2 } as const;
const first = (n: string) => n.split(" ")[0];

export interface Suggestion {
  id: string;
  kind: "promote" | "move" | "merge" | "ride" | "place";
  title: string;
  detail: string;
  volunteerId?: string;
  toSquad?: string;
  roleId?: string;
  moves?: { volunteer_id: string; squad_id: string }[];
}

/** Suggestions only. Nothing is applied until the organizer approves. */
export function recoverySuggestions(s: AdminState): Suggestion[] {
  if (!s.squads.length) return [];
  const out: Suggestion[] = [];
  const active = (id: string) => membersOf(s, id).filter((m) => m.status !== "cancelled");
  const squadName = (id: string) => s.squads.find((q) => q.id === id)?.name ?? "a squad";
  const holdsAccepted = (v: AdminVolunteer) => s.roles.some((r) => r.volunteer_id === v.id && r.state === "accepted");
  const isSolo = (v: AdminVolunteer, pool: AdminVolunteer[]) => pool.filter((o) => o.group_code === v.group_code).length === 1;
  const mainArea = (pool: AdminVolunteer[]) => {
    const c = new Map<string, number>();
    pool.forEach((m) => c.set(m.area, (c.get(m.area) ?? 0) + 1));
    return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  };
  const target = s.drive.squad_size;

  for (const sq of s.squads) {
    const act = active(sq.id);
    // coordinator gap
    const coord = s.roles.find((r) => r.squad_id === sq.id && r.role_key === "coordinator");
    if (coord && !coord.volunteer_id && act.length) {
      const pick = [...act].sort((a, b) => RANK[b.experience] - RANK[a.experience]
        || Number(b.status === "confirmed") - Number(a.status === "confirmed") || a.name.localeCompare(b.name))[0];
      out.push({
        id: `promote-${sq.id}`, kind: "promote", volunteerId: pick.id, roleId: coord.id, toSquad: sq.id,
        title: `Ask ${first(pick.name)} to coordinate ${sq.name}`,
        detail: `${sq.name} has no coordinator. ${first(pick.name)} ${pick.experience === "first_time" ? "is the best available fit" : "has been on a drive before"}. They'll get a request and choose whether to accept.`,
      });
    }

    // too small
    if (act.length > 0 && act.length < 3) {
      const area = mainArea(act);
      const donors = s.squads.filter((o) => o.id !== sq.id).map((o) => ({ o, act: active(o.id) }))
        .filter((d) => d.act.length - 1 >= 3 && d.act.length > act.length + 1)
        .sort((a, b) => b.act.length - a.act.length);
      let done = false;
      for (const d of donors) {
        const cand = d.act.filter((m) => isSolo(m, d.act) && !holdsAccepted(m))
          .sort((a, b) => Number(b.area === area) - Number(a.area === area)
            || Number(b.status === "confirmed") - Number(a.status === "confirmed")
            || RANK[b.experience] - RANK[a.experience] || a.name.localeCompare(b.name))[0];
        if (cand) {
          out.push({
            id: `move-${cand.id}-${sq.id}`, kind: "move", volunteerId: cand.id, toSquad: sq.id,
            moves: [{ volunteer_id: cand.id, squad_id: sq.id }],
            title: `Move ${first(cand.name)} from ${d.o.name} to ${sq.name}`,
            detail: `${sq.name} is down to ${act.length}. ${d.o.name} has ${d.act.length}. ${first(cand.name)} signed up alone${cand.area === area ? ` and is also from ${area}` : ""}, so no friends get separated.`,
          });
          done = true;
          break;
        }
      }
      if (!done) {
        const into = s.squads.filter((o) => o.id !== sq.id).map((o) => ({ o, act: active(o.id) }))
          .filter((d) => d.act.length + act.length <= target + 2)
          .sort((a, b) => Number(mainArea(b.act) === area) - Number(mainArea(a.act) === area) || a.act.length - b.act.length)[0];
        if (into) {
          out.push({
            id: `merge-${sq.id}-${into.o.id}`, kind: "merge", toSquad: into.o.id,
            moves: act.map((m) => ({ volunteer_id: m.id, squad_id: into.o.id })),
            title: `Merge ${sq.name} into ${into.o.name}`,
            detail: `${sq.name} has ${act.length} left. Together they'd be ${act.length + into.act.length}.`,
          });
        }
      }
    }
  }

  // orphaned ride needs
  for (const v of s.volunteers) {
    if (v.status === "cancelled" || !v.squad_id) continue;
    const needsRide = v.needs.includes("ride") || s.help.some((h) => h.volunteer_id === v.id && h.kind === "ride" && h.status === "open");
    if (!needsRide) continue;
    const mates = active(v.squad_id);
    if (mates.some((m) => m.id !== v.id && m.offers_ride && m.area === v.area)) continue;
    const driver = s.volunteers.find((d) => d.offers_ride && d.area === v.area && d.status !== "cancelled" && d.squad_id && d.squad_id !== v.squad_id);
    if (driver && active(driver.squad_id!).length < target + 1 && isSolo(v, mates)) {
      out.push({
        id: `ride-${v.id}`, kind: "ride", volunteerId: v.id, toSquad: driver.squad_id!,
        moves: [{ volunteer_id: v.id, squad_id: driver.squad_id! }],
        title: `Move ${first(v.name)} to ${squadName(driver.squad_id!)} for a ride`,
        detail: `${first(v.name)} needs a ride from ${v.area}. ${first(driver.name)} in ${squadName(driver.squad_id!)} offered one from the same area.`,
      });
    }
  }

  const unassigned = s.volunteers.filter((v) => !v.is_walkin && v.status !== "cancelled" && !v.squad_id);
  if (unassigned.length) {
    out.push({
      id: "place", kind: "place",
      title: `Place ${unassigned.length} new sign-up${unassigned.length > 1 ? "s" : ""} into squads`,
      detail: "Adds them to the best-fitting squads without moving anyone already placed.",
    });
  }
  return out;
}
