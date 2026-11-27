export type Experience = "first_time" | "been_before" | "led_before";
export type Availability = "full" | "first_half" | "second_half";
export type RoleKey = "coordinator" | "supplies" | "first_aid" | "photos";

export interface Vol {
  id: string;
  name: string;
  area: string;
  availability: Availability;
  experience: Experience;
  skills: string[];
  offers_ride: boolean;
  needs: string[];
  group_code: string;
}

export interface PlannedSquad {
  name: string;
  members: Vol[];
  meeting_point: string;
  mission: string;
  coordinator_id: string | null;
  roles: { role_key: RoleKey; volunteer_id: string }[];
  reasons: Record<string, string[]>;
  conflicts: string[];
}

export interface FormOptions {
  size: number;
  seed: number;
  areas: string[];
  mission?: string;
}

export interface FormResult {
  squads: PlannedSquad[];
  conflicts: string[];
  cost: number;
}
