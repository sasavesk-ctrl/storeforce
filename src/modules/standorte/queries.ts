import "server-only";
import { createClient } from "@/lib/supabase/server";
import { toLocationDay, WEEKDAYS, type Weekday } from "./hours";

type Db = Awaited<ReturnType<typeof createClient>>;

/** Tagesansicht eines Standorts (public.location_days; RLS gilt) */
export async function loadLocationDays(db: Db, locationId: string, from: string, to: string) {
  const { data, error } = await db.rpc("location_days", { p_location: locationId, p_from: from, p_to: to });
  if (error) console.error("Öffnungszeiten laden fehlgeschlagen", error.message);
  return (data ?? []).map(toLocationDay);
}

/** Wochentagsnamen aus den Übersetzungen, z. B. { 1: "Mo", … } */
export function dayNamesFrom(t: (key: string) => string, variant: "short" | "long" = "short") {
  return Object.fromEntries(WEEKDAYS.map((d) => [d, t(`locations.weekdays.${variant}.${d}`)])) as Record<Weekday, string>;
}
