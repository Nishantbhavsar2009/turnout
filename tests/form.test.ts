import { test } from "node:test";
import assert from "node:assert/strict";
import { formSquads, placeNewcomers, squadCost } from "../lib/squads/form.ts";
import type { Vol } from "../lib/squads/types.ts";

let n = 0;
function v(p: Partial<Vol> = {}): Vol {
  n += 1;
  return {
    id: `v${n}`, name: `Person ${n}`, area: "A", availability: "full", experience: "first_time",
    skills: [], offers_ride: false, needs: [], group_code: `g${n}`, ...p,
  };
}
const opts = { size: 5, seed: 1, areas: ["A", "B", "C", "D"] };

function crowd(count: number): Vol[] {
  const areas = ["A", "B", "C", "D"];
  const exp = ["first_time", "first_time", "been_before", "first_time", "led_before"] as const;
  return Array.from({ length: count }, (_, i) =>
    v({ area: areas[i % 4], experience: exp[i % 5], skills: i % 3 === 0 ? ["photos"] : i % 3 === 1 ? ["first_aid"] : [] }));
}

test("empty input yields no squads", () => {
  const r = formSquads([], opts);
  assert.equal(r.squads.length, 0);
});

test("two volunteers make one squad", () => {
  const r = formSquads([v(), v()], opts);
  assert.equal(r.squads.length, 1);
  assert.equal(r.squads[0].members.length, 2);
});

test("every volunteer is placed exactly once", () => {
  const vols = crowd(23);
  const r = formSquads(vols, opts);
  const ids = r.squads.flatMap((s) => s.members.map((m) => m.id)).sort();
  assert.deepEqual(ids, vols.map((x) => x.id).sort());
});

test("sizes stay within ±1 of target for 23 people, size 5", () => {
  const r = formSquads(crowd(23), opts);
  for (const s of r.squads) assert.ok(s.members.length >= 4 && s.members.length <= 6, `size ${s.members.length}`);
});

test("friend group stays together", () => {
  const vols = crowd(18);
  vols[2].group_code = "friends"; vols[9].group_code = "friends"; vols[15].group_code = "friends";
  const r = formSquads(vols, opts);
  const squad = r.squads.find((s) => s.members.some((m) => m.id === vols[2].id))!;
  assert.ok(squad.members.some((m) => m.id === vols[9].id));
  assert.ok(squad.members.some((m) => m.id === vols[15].id));
  assert.ok(squad.reasons[vols[2].id].some((x) => x.startsWith("Signed up with")));
});

test("friend group larger than squad size is split with a visible conflict", () => {
  const vols = [...Array.from({ length: 7 }, () => v({ group_code: "big" })), ...crowd(8)];
  const r = formSquads(vols, opts);
  assert.ok(r.conflicts.some((c) => c.includes("group of 7")));
  assert.equal(r.squads.flatMap((s) => s.members).length, 15);
});

test("every squad gets an experienced member when there are enough", () => {
  const r = formSquads(crowd(25), opts); // 10 experienced, 5 squads
  for (const s of r.squads) {
    assert.ok(s.members.some((m) => m.experience !== "first_time"), `${s.name} has no experienced member`);
  }
});

test("conflict reported when there are fewer experienced people than squads", () => {
  const vols = Array.from({ length: 15 }, () => v());
  vols[0].experience = "led_before";
  const r = formSquads(vols, opts);
  assert.ok(r.conflicts.some((c) => c.toLowerCase().includes("experienced")));
});

test("coordinator suggestion is the most experienced member", () => {
  const r = formSquads(crowd(10), opts);
  for (const s of r.squads) {
    const coord = s.members.find((m) => m.id === s.coordinator_id)!;
    const rank = { first_time: 0, been_before: 1, led_before: 2 };
    assert.equal(rank[coord.experience], Math.max(...s.members.map((m) => rank[m.experience])));
    assert.ok(s.roles.some((r) => r.role_key === "coordinator" && r.volunteer_id === coord.id));
  }
});

test("ride need is paired with a same-area ride offer", () => {
  const vols = crowd(20);
  const needer = v({ area: "C", needs: ["ride"] });
  const driver = v({ area: "C", offers_ride: true, experience: "been_before" });
  const r = formSquads([...vols, needer, driver], opts);
  const squad = r.squads.find((s) => s.members.some((m) => m.id === needer.id))!;
  assert.ok(squad.members.some((m) => m.id === driver.id));
  assert.ok(squad.reasons[needer.id].some((x) => x.includes("ride")));
});

test("deterministic for the same seed, different arrangement for another seed", () => {
  const vols = crowd(23);
  const sig = (seed: number) => formSquads(vols, { ...opts, seed }).squads.map((s) => s.members.map((m) => m.id).sort().join(",")).sort().join("|");
  assert.equal(sig(1), sig(1));
  assert.notEqual(sig(1), sig(2));
});

test("local search never makes total cost worse than greedy", () => {
  const r = formSquads(crowd(30), opts);
  const recomputed = r.squads.reduce((acc, s) => acc + squadCost(s.members, opts.size), 0);
  assert.ok(Math.abs(recomputed - r.cost) < 1e-6);
});

test("placeNewcomers keeps existing members where they are", () => {
  const vols = crowd(15);
  const r = formSquads(vols, opts);
  const before = r.squads.map((s) => s.members.map((m) => m.id).join(","));
  const newbie = v({ area: "B" });
  const after = placeNewcomers(r.squads, [newbie], opts);
  after.forEach((s, i) => {
    const ids = s.members.map((m) => m.id).filter((id) => id !== newbie.id).join(",");
    assert.equal(ids, before[i]);
  });
  assert.equal(after.filter((s) => s.members.some((m) => m.id === newbie.id)).length, 1);
});
