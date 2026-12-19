import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const REASONS = new Set(["gesperrt", "kein-profil", "abgemeldet"]);

/** Meldet ab und zeigt auf der Anmeldeseite den Grund (z. B. Zugang gesperrt). */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const reason = request.nextUrl.searchParams.get("grund");
  const url = new URL("/login", request.nextUrl.origin);
  if (reason && REASONS.has(reason)) url.searchParams.set("grund", reason);
  return NextResponse.redirect(url);
}
