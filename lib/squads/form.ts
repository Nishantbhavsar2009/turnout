import type { FormOptions, FormResult, PlannedSquad, RoleKey, Vol } from "./types.ts";

/** Explainable, deterministic squad formation. See docs/superpowers/specs §5. */

export const WEIGHTS = {
  size: 10, // × (size − target)²
  noExperienced: 40,
  areaSpread: 6, // × members outside the squad's main area
  availabilityClash: 8,
  rideUnmet: 12, // per ride need with no same-area ride offer in squad
  skill: -3, // × distinct skills (cap 5)
  newcomerHeavy: 5, // × newcomers beyond half the squad
} as const;

export const SQUAD_NAMES = [
  "Flamingo", "Kingfisher", "Heron", "Sarus", "Hornbill", "Bulbul", "Myna", "Peacock", "Kite", "Robin",
  "Sparrow", "Drongo", "Koel", "Pelican", "Stork", "Egret", "Lapwing", "Oriole", "Barbet", "Ibis",
];

const RANK = { first_time: 0, been_before: 1, led_before: 2 } as const;

function hash(s: string, seed: number): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}

export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
}

function mainArea(members: Vol[]): { area: string; count: number } {
  const counts = new Map<string, number>();
  for (const m of members) counts.set(m.area, (counts.get(m.area) ?? 0) + 1);
  let best = { area: members[0]?.area ?? "", count: 0 };
  for (const [area, count] of [...counts.entries()].sort()) if (count > best.count) best = { area, count };
  return best;
}

function hasRide(member: Vol, members: Vol[]): Vol | undefined {
  return members.find((o) => o.id !== member.id && o.offers_ride && o.area === member.area);
}

export function squadCost(members: Vol[], target: number): number {
  const size = members.length;
  if (size === 0) return 0;
  let cost = WEIGHTS.size * (size - target) ** 2;
  if (!members.some((m) => m.experience !== "first_time")) cost += WEIGHTS.noExperienced;
  cost += WEIGHTS.areaSpread * (size - mainArea(members).count);
  const avail = new Set(members.map((m) => m.availability));
  if (avail.has("first_half") && avail.has("second_half")) cost += WEIGHTS.availabilityClash;
  for (const m of members) if (m.needs.includes("ride") && !hasRide(m, members)) cost += WEIGHTS.rideUnmet;
  const skills = new Set(members.flatMap((m) => m.skills));
  cost += WEIGHTS.skill * Math.min(5, skills.size);
  const newcomers = members.filter((m) => m.experience === "first_time").length;
  const half = Math.floor(size / 2);
  if (newcomers > half) cost += WEIGHTS.newcomerHeavy * (newcomers - half);
  return cost;
}

type Unit = Vol[];

function buildUnits(vols: Vol[], size: number, conflicts: string[]): Unit[] {
  const groups = new Map<string, Vol[]>();
  for (const v of vols) groups.set(v.group_code, [...(groups.get(v.group_code) ?? []), v]);
  const units: Unit[] = [];
  for (const g of groups.values()) {
    if (g.length > size) {
      conflicts.push(`A friend group of ${g.length} (${g.map((m) => shortName(m.name).split(" ")[0]).join(", ")}) is bigger than a squad, so it was split across squads.`);
      for (let i = 0; i < g.length; i += size) units.push(g.slice(i, i + size));
    } else units.push(g);
  }
  return units;
}

function squadCount(n: number, size: number): number {
  if (n === 0) return 0;
  let k = Math.max(1, Math.round(n / size));
  while (n / k > size + 1) k += 1;
  return k;
}

export function formSquads(vols: Vol[], opts: FormOptions): FormResult {
  const S = opts.size;
  const conflicts: string[] = [];
  if (vols.length === 0) return { squads: [], conflicts, cost: 0 };
  const units = buildUnits(vols, S, conflicts);
  const k = squadCount(vols.length, S);
  const h = (u: Unit) => hash(u.map((m) => m.id).join(","), opts.seed);
  const best = (u: Unit) => Math.max(...u.map((m) => RANK[m.experience]));

  // 1. anchors: most experienced units, spread across areas
  const byExp = [...units].sort((a, b) => best(b) - best(a) || h(a) - h(b));
  const anchors: Unit[] = [];
  const usedAreas = new Set<string>();
  for (const pass of [0, 1]) {
    for (const u of byExp) {
      if (anchors.length >= k) break;
      if (anchors.includes(u)) continue;
      if (pass === 0 && (best(u) === 0 || usedAreas.has(u[0].area))) continue;
      anchors.push(u);
      usedAreas.add(u[0].area);
    }
  }
  const groups: Vol[][] = anchors.map((u) => [...u]);

  // 2. greedy placement: biggest units first
  const rest = units.filter((u) => !anchors.includes(u)).sort((a, b) => b.length - a.length || h(a) - h(b));
  for (const u of rest) {
    let bestIdx = -1;
    let bestDelta = Infinity;
    for (let pass = 0; pass < 2 && bestIdx < 0; pass++) {
      groups.forEach((g, i) => {
        if (pass === 0 && g.length + u.length > S + 1) return;
        const delta = squadCost([...g, ...u], S) - squadCost(g, S);
        if (delta < bestDelta - 1e-9) { bestDelta = delta; bestIdx = i; }
      });
    }
    groups[bestIdx].push(...u);
  }

  // 3. local search over solo volunteers (friend groups never split)
  const groupSize = new Map<string, number>();
  for (const u of units) for (const m of u) groupSize.set(m.id, u.length);
  const solo = (m: Vol) => groupSize.get(m.id) === 1;
  const minSize = Math.max(2, S - 1);
  for (let pass = 0; pass < 400; pass++) {
    let improved = false;
    for (let a = 0; a < groups.length; a++) {
      for (let b = 0; b < groups.length; b++) {
        if (a === b) continue;
        const A = groups[a], B = groups[b];
        const base = squadCost(A, S) + squadCost(B, S);
        for (const m of A.filter(solo)) {
          // move m: A → B
          if (A.length - 1 >= minSize && B.length + 1 <= S + 1) {
            const nA = A.filter((x) => x !== m), nB = [...B, m];
            if (squadCost(nA, S) + squadCost(nB, S) < base - 1e-9) {
              groups[a] = nA; groups[b] = nB; improved = true; break;
            }
          }
          // swap m with a solo of B
          let swapped = false;
          for (const o of B.filter(solo)) {
            const nA = [...A.filter((x) => x !== m), o], nB = [...B.filter((x) => x !== o), m];
            if (squadCost(nA, S) + squadCost(nB, S) < base - 1e-9) {
              groups[a] = nA; groups[b] = nB; improved = true; swapped = true; break;
            }
          }
          if (swapped) break;
        }
      }
    }
    if (!improved) break;
  }

  const squads = groups.map((g, i) => describeSquad(g, i, opts));
  const expCount = vols.filter((m) => m.experience !== "first_time").length;
  if (expCount < k) conflicts.push(`Only ${expCount} experienced volunteer${expCount === 1 ? "" : "s"} for ${k} squads, so some squads have no one who has done a drive before.`);
  return { squads, conflicts, cost: groups.reduce((acc, g) => acc + squadCost(g, S), 0) };
}

const ROLE_SKILL: Record<Exclude<RoleKey, "coordinator">, string> = {
  supplies: "logistics", first_aid: "first_aid", photos: "photos",
};
const ROLE_LABEL: Record<RoleKey, string> = {
  coordinator: "coordinator", supplies: "supplies lead", first_aid: "first-aid buddy", photos: "photo & impact recorder",
};
const EXP_TEXT = { first_time: "first drive", been_before: "has been on a drive before", led_before: "has led a drive before" };

export function describeSquad(members: Vol[], index: number, opts: FormOptions, name?: string): PlannedSquad {
  const seed = opts.seed;
  const sorted = [...members].sort((a, b) => RANK[b.experience] - RANK[a.experience]
    || Number(a.needs.length > 0) - Number(b.needs.length > 0) || hash(a.id, seed) - hash(b.id, seed));
  const coordinator = sorted[0] ?? null;
  const roles: PlannedSquad["roles"] = [];
  const taken = new Set<string>();
  if (coordinator) { roles.push({ role_key: "coordinator", volunteer_id: coordinator.id }); taken.add(coordinator.id); }
  for (const key of ["first_aid", "supplies", "photos"] as const) {
    const pick = sorted.find((m) => !taken.has(m.id) && m.skills.includes(ROLE_SKILL[key]))
      ?? sorted.find((m) => m.skills.includes(ROLE_SKILL[key]) && m.id !== coordinator?.id);
    if (pick && !roles.some((r) => r.volunteer_id === pick.id && r.role_key !== key)) {
      roles.push({ role_key: key, volunteer_id: pick.id });
      taken.add(pick.id);
    }
  }

  const { area } = mainArea(members);
  const reasons: Record<string, string[]> = {};
  const conflicts: string[] = [];
  for (const m of members) {
    const r: string[] = [];
    const friends = members.filter((o) => o.id !== m.id && o.group_code === m.group_code);
    if (friends.length) r.push(`Signed up with ${friends.map((f) => shortName(f.name).split(" ")[0]).join(" and ")}`);
    const sameArea = members.filter((o) => o.id !== m.id && o.area === m.area).length;
    if (sameArea > 0) r.push(`${sameArea} other${sameArea === 1 ? "" : "s"} from ${m.area}`);
    if (coordinator && m.id === coordinator.id) r.push(`Suggested coordinator: ${EXP_TEXT[m.experience]}`);
    else if (m.experience === "first_time" && coordinator && coordinator.experience !== "first_time")
      r.push(`First drive, so teamed with ${shortName(coordinator.name).split(" ")[0]}, who ${EXP_TEXT[coordinator.experience]}`);
    if (m.needs.includes("ride")) {
      const driver = hasRide(m, members);
      if (driver) r.push(`Can get a ride with ${shortName(driver.name).split(" ")[0]} from ${m.area}`);
    }
    if (m.offers_ride) {
      const riders = members.filter((o) => o.needs.includes("ride") && o.area === m.area && o.id !== m.id);
      if (riders.length) r.push(`Can offer ${riders.map((x) => shortName(x.name).split(" ")[0]).join(" and ")} a ride`);
    }
    for (const role of roles) if (role.volunteer_id === m.id && role.role_key !== "coordinator") r.push(`Suggested ${ROLE_LABEL[role.role_key]} (listed this skill)`);
    reasons[m.id] = r;
    if (m.needs.includes("ride") && !hasRide(m, members)) conflicts.push(`${shortName(m.name)} needs a ride and no one from ${m.area} in this squad offered one.`);
  }
  if (members.length && !members.some((m) => m.experience !== "first_time")) conflicts.push("No one in this squad has been on a drive before.");
  const avail = new Set(members.map((m) => m.availability));
  if (avail.has("first_half") && avail.has("second_half")) conflicts.push("Some members can only come for the first half and some only for the second half.");

  return {
    name: name ?? `Squad ${SQUAD_NAMES[index % SQUAD_NAMES.length]}${index >= SQUAD_NAMES.length ? ` ${Math.floor(index / SQUAD_NAMES.length) + 1}` : ""}`,
    members,
    meeting_point: area,
    mission: `Zone ${index + 1}`,
    coordinator_id: coordinator?.id ?? null,
    roles,
    reasons,
    conflicts,
  };
}

/** Place new sign-ups into existing squads without moving anyone already placed. */
export function placeNewcomers(existing: PlannedSquad[], newcomers: Vol[], opts: FormOptions): PlannedSquad[] {
  const S = opts.size;
  const groups = existing.map((s) => [...s.members]);
  const names = existing.map((s) => s.name);
  for (const m of [...newcomers].sort((a, b) => hash(a.id, opts.seed) - hash(b.id, opts.seed))) {
    let idx = groups.findIndex((g) => g.some((o) => o.group_code === m.group_code));
    if (idx < 0) {
      let bestDelta = Infinity;
      groups.forEach((g, i) => {
        if (g.length + 1 > S + 1) return;
        const delta = squadCost([...g, m], S) - squadCost(g, S);
        if (delta < bestDelta - 1e-9) { bestDelta = delta; idx = i; }
      });
    }
    if (idx < 0) { groups.push([]); names.push(undefined as unknown as string); idx = groups.length - 1; }
    groups[idx].push(m);
  }
  return groups.map((g, i) => {
    const d = describeSquad(g, i, opts, names[i]);
    const prev = existing[i];
    return prev ? { ...d, meeting_point: prev.meeting_point, mission: prev.mission } : d;
  });
}
