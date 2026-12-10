import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * The project URL and publishable key are public by design (every visitor's
 * browser receives them); the database's row-level security rules decide who
 * can read what. Defaults point at the "athletic-ai" Supabase project so the app
 * works without any Vercel settings. Env vars override them if set.
 */
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://jyykpiymfswizzxmzvnk.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_6aC87S3PZzswS8UXHVTngQ_TM_AIdyc";

let browserClient: SupabaseClient | null = null;

/** One shared client per browser tab; it keeps the coach's login in localStorage. */
export function supabase(): SupabaseClient {
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return browserClient;
}

/** Server side: checks the bearer token a browser sent and returns the coach, or null. */
export async function coachFromRequest(
  request: Request,
): Promise<{ id: string; coachName: string } | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const server = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await server.auth.getUser(token);
  if (error || !data.user) return null;
  const meta = data.user.user_metadata ?? {};
  return { id: data.user.id, coachName: String(meta.coach_name || "").trim() || "Coach" };
}

/** Server side: a client that acts as the coach (row-level security applies), using their own token. */
export function supabaseAsCoach(request: Request): SupabaseClient {
  const header = request.headers.get("authorization") ?? "";
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: header } },
  });
}
