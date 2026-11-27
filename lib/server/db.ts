import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase environment is not configured");
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

const MESSAGES: Record<string, string> = {
  TO_FORBIDDEN: "This link doesn't give access to that. Check you're using the right private link.",
  TO_NOT_FOUND: "We couldn't find that. The link may be mistyped or the drive was removed.",
  TO_EXPIRED: "This demo has expired. Start a fresh one from the demo page.",
  TO_CLOSED: "Sign-ups for this drive have closed.",
  TO_FULL: "This drive has reached its sign-up limit.",
  TO_TITLE: "Give the drive a name of at least 3 characters.",
  TO_ORG: "Add your group's name.",
  TO_DATE: "Pick a valid start date and time.",
  TO_AREAS: "Add between 1 and 8 areas volunteers come from.",
  TO_SIZE: "Squad size must be between 3 and 8.",
  TO_NAME: "Add your name.",
  TO_AREA: "Choose the area you'll come from.",
  TO_TAKEN: "Someone else already took that role.",
  TO_LIMIT: "That's the limit for now.",
  TO_CHECKED_IN: "You're already checked in, so your status can't change.",
  TO_NOT_CHECKED_IN: "Feedback opens after you check in at the drive.",
  TO_BAD_INPUT: "Something in that request wasn't valid. Refresh and try again.",
  TO_BUSY: "Too many demos are running right now. Try again in a few minutes.",
};

export class RpcError extends Error {
  code: string;
  constructor(code: string) {
    super(MESSAGES[code] ?? "Something went wrong. Try again in a moment.");
    this.code = code;
  }
}

export async function rpc<T = Record<string, unknown>>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db().rpc(fn, args);
  if (error) {
    const code = /TO_[A-Z_]+/.exec(error.message)?.[0] ?? "UNKNOWN";
    if (code === "UNKNOWN") console.error(`[rpc ${fn}]`, error.message);
    throw new RpcError(code);
  }
  return data as T;
}

export function errorMessage(e: unknown): string {
  return e instanceof RpcError ? e.message : "Something went wrong. Try again in a moment.";
}
