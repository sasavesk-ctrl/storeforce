import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Supabase-Client mit vollen Rechten (umgeht RLS).
 * NUR in Server Actions verwenden, NACHDEM die Berechtigung des Aufrufers geprüft wurde.
 * Nie an den Browser weitergeben.
 */
export function createAdminClient() {
  const { url } = supabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) {
    throw new Error("SUPABASE_SECRET_KEY fehlt in .env.local");
  }
  return createClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
