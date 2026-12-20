import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Supabase-Client für Server Components, Server Actions und Route Handlers.
 * Arbeitet mit den Rechten des eingeloggten Users – die Datenbank (RLS) entscheidet,
 * was er sehen und ändern darf.
 */
export async function createClient() {
  const { url, key } = supabaseEnv();
  const cookieStore = await cookies();
  // Supabase prüft den Ablauf des Tokens mit der aktuellen Uhrzeit.
  // io() hält diese Prüfung aus jedem Vorab-Rendern heraus – sie läuft nur bei echten Anfragen.
  await io();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // In Server Components dürfen keine Cookies gesetzt werden.
          // Das Auffrischen der Sitzung übernimmt der Proxy (src/proxy.ts).
        }
      },
    },
  });
}
