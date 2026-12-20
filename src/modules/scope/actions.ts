"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/** Bereich wählen (Block 5). Die Datenbank lässt nur eigene Knoten zu. */
export async function setScope(nodeId: string): Promise<{ error?: string }> {
  const user = await requireUser();
  const id = z.guid().safeParse(nodeId);
  const option = user.assignments.find((a) => a.nodeId === nodeId);
  if (!id.success || !option) return { error: "scope.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "set_my_scope",
    option.kind === "location" ? { p_location: nodeId } : { p_unit: nodeId },
  );
  if (error) return { error: "common.unexpectedError" };
  revalidatePath("/", "layout");
  return {};
}
