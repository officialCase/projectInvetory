import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/** Server client with service role (bypasses RLS). Use in API routes only. */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  return createSupabaseClient(url, key);
}
