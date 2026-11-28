import { test } from "node:test";
import assert from "node:assert/strict";
import { squadReadiness, overview } from "../lib/rules/readiness.ts";
import { recoverySuggestions } from "../lib/rules/recovery.ts";
import type { AdminState, AdminVolunteer, Role, Squad } from "../lib/types.ts";

let n = 0;
function vol(p: Partial<AdminVolunteer>): AdminVolunteer {
  n += 1;
  return {
    id: `v${n}`, name: `Person ${n}`, contact: "", area: "A", availability: "full", experience: "first_time", skills: [],
    offers_ride: false, needs: [], needs_note: "", group_code: `g${n}`, status: "confirmed", cancel_reason: "", squad_id: null,
    reasons: [], checked_items: [], checkin_code: `C${n}`, is_walkin: false, is_simulated: false, created_at: "2026-01-01", ...p,
  };
}
function squad(id: string, name = id): Squad {
  return { id, name, mission: "", meeting_point: "A", coordinator_id: null, conflicts: [], position: 0 };
}
function roles(squadId: string, coord?: string, state: Role["state"] = "accepted"): Role[] {
  return (["coordinator", "supplies", "first_aid", "photos"] as const).map((k, i) => ({
    id: `${squadId}-${k}`, squad_id: squadId, role_key: k,
    volunteer_id: k === "coordinator" ? coord ?? null : `filled${i}`, state: k === "coordinator" ? (coord ? state : "open") : "accepted",
  }));
}
function state(p: Partial<AdminState>): AdminState {
  return {
    drive: { slug: "s", title: "T", org_name: "O", mission: "", description: "", location: "", starts_at: "2026-12-10T02:00:00Z",
      ends_at: null, areas: ["A", "B"], squad_size: 5, checklist: [], is_demo: false, signed_up: 0, squads_formed: true, id: "d",
      metrics: [], metric_values: {}, baseline: null, report_published: false, squads_seed: 1, expires_at: null },
    volunteers: [], squads: [], roles: [], help: [], checkins: [], feedback: [], activity: [], ...p,
  };
}
const FAR = new Date("2026-12-01T00:00:00Z");
const NEAR = new Date("2026-12-09T20:00:00Z"); // 6h before start

test("ready: enough confirmed, coordinator accepted and confirmed, no open help", () => {
  const ms = [vol({ squad_id: "s1", experience: "been_before" }), vol({ squad_id: "s1" }), vol({ squad_id: "s1" })];
  const r = squadReadiness(state({ squads: [squad("s1")], volunteers: ms, roles: roles("s1", ms[0].id) }), "s1", FAR);
  assert.equal(r.state, "ready");
});

test("attention: coordinator not accepted", () => {
  const ms = [vol({ squad_id: "s1" }), vol({ squad_id: "s1" }), vol({ squad_id: "s1" })];
  const r = squadReadiness(state({ squads: [squad("s1")], volunteers: ms, roles: roles("s1", ms[0].id, "suggested") }), "s1", FAR);
  assert.equal(r.state, "attention");
  assert.ok(r.reasons.some((x) => x.includes("coordinator")));
});

test("attention: open help request in squad", () => {
  const ms = [vol({ squad_id: "s1" }), vol({ squad_id: "s1" }), vol({ squad_id: "s1" })];
  const s = state({ squads: [squad("s1")], volunteers: ms, roles: roles("s1", ms[0].id),
    help: [{ id: "h", volunteer_id: ms[1].id, kind: "ride", note: "", status: "open", reply: "", created_at: "" }] });
  const r = squadReadiness(s, "s1", FAR);
  assert.equal(r.state, "attention");
  assert.ok(r.reasons.some((x) => x.includes("help")));
});

test("risk: fewer than 3 active members", () => {
  const ms = [vol({ squad_id: "s1" }), vol({ squad_id: "s1" }), vol({ squad_id: "s1", status: "cancelled" })];
  const r = squadReadiness(state({ squads: [squad("s1")], volunteers: ms, roles: roles("s1", ms[0].id) }), "s1", FAR);
  assert.equal(r.state, "risk");
});

test("risk: under half confirmed within 24h of start", () => {
  const ms = [vol({ squad_id: "s1" }), ...Array.from({ length: 4 }, () => vol({ squad_id: "s1", status: "registered" }))];
  const s = state({ squads: [squad("s1")], volunteers: ms, roles: roles("s1", ms[0].id) });
  assert.equal(squadReadiness(s, "s1", NEAR).state, "risk");
  assert.notEqual(squadReadiness(s, "s1", FAR).state, "risk");
});

test("overview counts", () => {
  const ms = [vol({ status: "confirmed" }), vol({ status: "registered" }), vol({ status: "cancelled" }), vol({ is_walkin: true })];
  const o = overview(state({ volunteers: ms, help: [{ id: "h", volunteer_id: ms[0].id, kind: "ride", note: "", status: "open", reply: "", created_at: "" }] }), FAR);
  assert.equal(o.registered, 3);
  assert.equal(o.confirmed, 1);
  assert.equal(o.waiting, 1);
  assert.equal(o.cancelled, 1);
  assert.equal(o.openHelp, 1);
});

test("recovery: coordinator cancelled → promote most experienced confirmed member", () => {
  const ms = [vol({ squad_id: "s1", status: "cancelled", experience: "led_before" }), vol({ squad_id: "s1", experience: "been_before" }),
    vol({ squad_id: "s1" }), vol({ squad_id: "s1" })];
  const s = state({ squads: [squad("s1")], volunteers: ms, roles: roles("s1") });
  const sug = recoverySuggestions(s);
  const p = sug.find((x) => x.kind === "promote");
  assert.ok(p);
  assert.equal(p!.volunteerId, ms[1].id);
});

test("recovery: small squad gets a solo from the biggest same-area squad, friend groups untouched", () => {
  const small = [vol({ squad_id: "s1", area: "B", experience: "been_before" }), vol({ squad_id: "s1", area: "B" }),
    vol({ squad_id: "s1", area: "B", status: "cancelled" })];
  const big = [vol({ squad_id: "s2", area: "A", group_code: "pair" }), vol({ squad_id: "s2", area: "A", group_code: "pair" }),
    vol({ squad_id: "s2", area: "A" }), vol({ squad_id: "s2", area: "B" }), vol({ squad_id: "s2", area: "A", experience: "been_before" }), vol({ squad_id: "s2", area: "A" })];
  const s = state({ squads: [squad("s1"), squad("s2")], volunteers: [...small, ...big], roles: [...roles("s1", small[0].id), ...roles("s2", big[4].id)] });
  const mv = recoverySuggestions(s).find((x) => x.kind === "move");
  assert.ok(mv);
  assert.equal(mv!.volunteerId, big[3].id); // same area B, solo
  assert.equal(mv!.toSquad, "s1");
});

test("recovery: prefers moving someone who has confirmed over someone who hasn't replied", () => {
  const small = [vol({ squad_id: "s1", area: "B", experience: "been_before" }), vol({ squad_id: "s1", area: "B" })];
  const big = [vol({ squad_id: "s2", area: "A", experience: "led_before", status: "registered", name: "Aaron" }),
    vol({ squad_id: "s2", area: "A", name: "Zed" }), vol({ squad_id: "s2", area: "A" }), vol({ squad_id: "s2", area: "A" }),
    vol({ squad_id: "s2", area: "A", experience: "been_before" })];
  const s = state({ squads: [squad("s1"), squad("s2")], volunteers: [...small, ...big], roles: [...roles("s1", small[0].id), ...roles("s2", big[4].id)] });
  const mv = recoverySuggestions(s).find((x) => x.kind === "move");
  assert.ok(mv);
  assert.notEqual(mv!.volunteerId, big[0].id);
  assert.equal(s.volunteers.find((v) => v.id === mv!.volunteerId)!.status, "confirmed");
});

test("recovery: no suggestions for a healthy drive", () => {
  const ms = [vol({ squad_id: "s1", experience: "been_before" }), vol({ squad_id: "s1" }), vol({ squad_id: "s1" })];
  assert.equal(recoverySuggestions(state({ squads: [squad("s1")], volunteers: ms, roles: roles("s1", ms[0].id) })).length, 0);
});

test("recovery: unassigned newcomers produce a place suggestion", () => {
  const ms = [vol({ squad_id: "s1", experience: "been_before" }), vol({ squad_id: "s1" }), vol({ squad_id: "s1" }), vol({ squad_id: null, status: "registered" })];
  const sug = recoverySuggestions(state({ squads: [squad("s1")], volunteers: ms, roles: roles("s1", ms[0].id) }));
  assert.ok(sug.some((x) => x.kind === "place"));
});

test("open optional roles are a note, not a blocker", () => {
  const ms = [vol({ squad_id: "s1", experience: "been_before" }), vol({ squad_id: "s1" }), vol({ squad_id: "s1" })];
  const rs = roles("s1", ms[0].id).map((r) => (r.role_key === "coordinator" ? r : { ...r, volunteer_id: null, state: "open" as const }));
  const r = squadReadiness(state({ squads: [squad("s1")], volunteers: ms, roles: rs }), "s1", FAR);
  assert.equal(r.state, "ready");
  assert.ok(r.reasons.some((x) => x.includes("optional")));
});
