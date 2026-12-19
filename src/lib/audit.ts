import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

/**
 * Schreibt ein Ereignis ins Audit-Log, das keine Tabellenänderung ist
 * (z. B. Anmeldung, Passwort-Reset angefordert). Tabellenänderungen protokolliert
 * die Datenbank selbst per Trigger.
 */
export async function writeAudit(entry: {
  action: string;
  actorId?: string | null;
  companyId?: string | null;
  targetTable?: string;
  targetId?: string;
  meta?: Json;
}) {
  const { error } = await createAdminClient()
    .from("audit_log")
    .insert({
      action: entry.action,
      actor_id: entry.actorId ?? null,
      company_id: entry.companyId ?? null,
      target_table: entry.targetTable ?? null,
      target_id: entry.targetId ?? null,
      meta: entry.meta ?? null,
    });
  if (error) console.error("Audit-Eintrag fehlgeschlagen", entry.action, error.message);
}
