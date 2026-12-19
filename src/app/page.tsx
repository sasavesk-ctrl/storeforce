import { Suspense } from "react";
import { redirect } from "next/navigation";
import { homePathFor, requireUser } from "@/lib/auth/session";

async function RedirectHome() {
  const user = await requireUser();
  redirect(homePathFor(user));
  return null;
}

/** Einstieg: leitet je nach Benutzer auf die passende Startseite (E32). */
export default function Home() {
  return (
    <Suspense fallback={null}>
      <RedirectHome />
    </Suspense>
  );
}
