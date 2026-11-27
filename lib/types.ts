import type { Availability, Experience, RoleKey } from "./squads/types.ts";

export type Status = "registered" | "confirmed" | "needs_help" | "cancelled";

export interface DrivePublic {
  slug: string; title: string; org_name: string; mission: string; description: string; location: string;
  starts_at: string; ends_at: string | null; areas: string[]; squad_size: number; checklist: string[];
  is_demo: boolean; signed_up: number; squads_formed: boolean; group_host?: string | null;
}

export interface Metric { key: string; label: string; unit: string }
export interface Baseline { label: string; registered: number; attended: number }

export interface AdminDrive extends DrivePublic {
  id: string; metrics: Metric[]; metric_values: Record<string, number>; baseline: Baseline | null;
  report_published: boolean; squads_seed: number; expires_at: string | null;
}

export interface AdminVolunteer {
  id: string; name: string; contact: string; area: string; availability: Availability; experience: Experience;
  skills: string[]; offers_ride: boolean; needs: string[]; needs_note: string; group_code: string; status: Status;
  cancel_reason: string; squad_id: string | null; reasons: string[]; checked_items: string[]; checkin_code: string;
  is_walkin: boolean; is_simulated: boolean; created_at: string;
}

export interface Squad { id: string; name: string; mission: string; meeting_point: string; coordinator_id: string | null; conflicts: string[]; position: number }
export interface Role { id: string; squad_id: string; role_key: RoleKey; volunteer_id: string | null; state: "open" | "suggested" | "accepted" }
export interface Help { id: string; volunteer_id: string; kind: "ride" | "supplies" | "timing" | "other"; note: string; status: "open" | "resolved"; reply: string; created_at: string }
export interface Checkin { volunteer_id: string; at: string; method: string }
export interface Feedback { team_score: number; come_again: "yes" | "maybe" | "no"; note: string }
export interface Activity { kind: string; text: string; at: string }

export interface AdminState {
  drive: AdminDrive; volunteers: AdminVolunteer[]; squads: Squad[]; roles: Role[]; help: Help[];
  checkins: Checkin[]; feedback: Feedback[]; activity: Activity[];
}

export interface Mate { id: string; short: string; area: string; experience: Experience; is_me: boolean; confirmed: boolean; offers_ride: boolean; skills: string[]; contact: string | null; items: number }
export interface VolRole { id: string; role_key: RoleKey; state: Role["state"]; holder: string | null; is_me: boolean }

export interface VolState {
  drive: DrivePublic;
  me: {
    id: string; name: string; short: string; area: string; status: Status; availability: Availability; experience: Experience;
    skills: string[]; offers_ride: boolean; needs: string[]; share_contact: boolean; group_code: string; checkin_code: string;
    checked_items: string[]; reasons: string[]; squad_note: string; checked_in_at: string | null; feedback_given: boolean;
  };
  help: { id: string; kind: Help["kind"]; note: string; status: Help["status"]; reply: string; created_at: string }[];
  group_size: number;
  squad?: { id: string; name: string; mission: string; meeting_point: string };
  mates?: Mate[];
  roles?: VolRole[];
  item_counts?: Record<string, number>;
}

export const ROLE_LABELS: Record<RoleKey, string> = {
  coordinator: "Squad coordinator",
  supplies: "Supplies lead",
  first_aid: "First-aid buddy",
  photos: "Photo & impact recorder",
};
export const ROLE_HINTS: Record<RoleKey, string> = {
  coordinator: "Meets everyone at the meeting point and does a quick headcount.",
  supplies: "Collects gloves and bags for the squad from the organizer desk.",
  first_aid: "Carries the squad's first-aid pouch and keeps an eye out.",
  photos: "Takes a few before/after photos and notes how many bags were filled.",
};
export const SKILL_LABELS: Record<string, string> = {
  first_aid: "First aid", photos: "Photos", logistics: "Logistics", outreach: "Talking to people",
  heavy_lifting: "Heavy lifting", local_language: "Local language",
};
export const NEED_LABELS: Record<string, string> = {
  ride: "A ride", supplies: "Supplies (gloves etc.)", accessibility: "Accessibility support", quiet_task: "A quieter task",
};
export const EXPERIENCE_LABELS: Record<Experience, string> = {
  first_time: "First drive", been_before: "Been before", led_before: "Has led a drive",
};
export const AVAILABILITY_LABELS: Record<Availability, string> = {
  full: "Whole time", first_half: "First half only", second_half: "Second half only",
};
export const HELP_LABELS: Record<Help["kind"], string> = {
  ride: "Getting there", supplies: "Supplies", timing: "Timing", other: "Something else",
};
