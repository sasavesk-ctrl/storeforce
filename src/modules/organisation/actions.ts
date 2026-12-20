"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CANTONS } from "@/modules/standorte/cantons";
import { requireCompanyContext } from "@/lib/auth/session";
import { ROLES } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export type OrgFormState = { error?: string; success?: string } | undefined;

/*
 * Schreibende Abläufe der Organisation. Sie laufen mit dem Konto der Person, die Datenbank
 * prüft Rolle × Knoten selbst (app.can). Im Support-Zugriff wird nichts geändert (E55).
 */

const id = z.guid();
const name = z.string().trim().min(1).max(120);
const shortCode = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/);
const optionalId = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.guid().nullable());

const HINTS: Record<string, string> = {
  has_active_children: "organisation.errors.hasActiveChildren",
  cycle: "organisation.errors.cycle",
  parent_inactive: "organisation.errors.parentInactive",
  code_taken: "organisation.errors.codeTaken",
  canton: "organisation.errors.canton",
  wrong_node: "organisation.errors.wrongNode",
  rank: "organisation.errors.rank",
  exists: "organisation.errors.exists",
  last_company_admin: "organisation.errors.lastAdmin",
  root: "organisation.errors.root",
  auto_role: "employees.errors.autoRole",
};

function mapError(error: { code?: string; hint?: string | null; message: string }) {
  if (error.hint && HINTS[error.hint]) return HINTS[error.hint];
  if (error.code === "42501") return "organisation.errors.forbidden";
  console.error("Organisation: Änderung fehlgeschlagen", error.code, error.message);
  return "common.unexpectedError";
}

async function writer() {
  const ctx = await requireCompanyContext();
  if (ctx.readOnly) return null;
  return createClient();
}

async function run(call: (db: Awaited<ReturnType<typeof createClient>>) => PromiseLike<{ error: { code?: string; hint?: string | null; message: string } | null }>, success: string): Promise<OrgFormState> {
  const db = await writer();
  if (!db) return { error: "organisation.errors.readOnly" };
  const { error } = await call(db);
  if (error) return { error: mapError(error) };
  revalidatePath("/organisation");
  // Rollen erscheinen auch auf den Personenseiten (Etappe 3)
  revalidatePath("/mitarbeiter", "layout");
  return { success };
}

const invalid = { error: "organisation.errors.invalid" } as const;

export async function createUnit(_prev: OrgFormState, formData: FormData): Promise<OrgFormState> {
  const parsed = z
    .object({ parent: id, name, levelType: optionalId })
    .safeParse({ parent: formData.get("parent"), name: formData.get("name"), levelType: formData.get("levelType") ?? undefined });
  if (!parsed.success) return invalid;
  const { parent, name: n, levelType } = parsed.data;
  return run((db) => db.rpc("create_org_unit", { p_parent: parent, p_name: n, p_level_type: levelType ?? undefined }), "organisation.unitCreated");
}

export async function updateUnit(_prev: OrgFormState, formData: FormData): Promise<OrgFormState> {
  const parsed = z
    .object({ unit: id, name, levelType: optionalId })
    .safeParse({ unit: formData.get("unit"), name: formData.get("name"), levelType: formData.get("levelType") ?? undefined });
  if (!parsed.success) return invalid;
  const { unit, name: n, levelType } = parsed.data;
  return run((db) => db.rpc("update_org_unit", { p_unit: unit, p_name: n, p_level_type: levelType ?? undefined }), "common.saved");
}

export async function createLocation(_prev: OrgFormState, formData: FormData): Promise<OrgFormState> {
  const parsed = z
    .object({ unit: id, name, code: shortCode, canton: z.enum(CANTONS) })
    .safeParse({ unit: formData.get("unit"), name: formData.get("name"), code: formData.get("code"), canton: formData.get("canton") });
  if (!parsed.success) return parsed.error.issues.some((i) => i.path[0] === "canton") ? { error: "organisation.errors.canton" } : invalid;
  const { unit, name: n, code, canton } = parsed.data;
  return run(
    (db) => db.rpc("create_location", { p_unit: unit, p_name: n, p_short_code: code, p_canton: canton }),
    "organisation.locationCreated",
  );
}

export async function updateLocation(_prev: OrgFormState, formData: FormData): Promise<OrgFormState> {
  const parsed = z
    .object({ location: id, name, code: shortCode })
    .safeParse({ location: formData.get("location"), name: formData.get("name"), code: formData.get("code") });
  if (!parsed.success) return invalid;
  const { location, name: n, code } = parsed.data;
  return run((db) => db.rpc("update_location", { p_location: location, p_name: n, p_short_code: code }), "common.saved");
}

export async function moveNode(_prev: OrgFormState, formData: FormData): Promise<OrgFormState> {
  const parsed = z
    .object({ node: id, kind: z.enum(["unit", "location"]), target: id })
    .safeParse({ node: formData.get("node"), kind: formData.get("kind"), target: formData.get("target") });
  if (!parsed.success) return invalid;
  const { node, kind, target } = parsed.data;
  return run(
    (db) =>
      kind === "unit"
        ? db.rpc("move_org_unit", { p_unit: node, p_new_parent: target })
        : db.rpc("move_location", { p_location: node, p_new_unit: target }),
    "organisation.moved",
  );
}

export async function setNodeActive(node: string, kind: "unit" | "location", active: boolean): Promise<OrgFormState> {
  if (!id.safeParse(node).success || !["unit", "location"].includes(kind)) return invalid;
  return run(
    (db) =>
      kind === "unit"
        ? db.rpc("set_org_unit_active", { p_unit: node, p_active: active })
        : db.rpc("set_location_active", { p_location: node, p_active: active }),
    active ? "organisation.reactivated" : "organisation.deactivated",
  );
}

export async function assignRole(_prev: OrgFormState, formData: FormData): Promise<OrgFormState> {
  const parsed = z
    .object({ profile: id, role: z.enum(ROLES), node: id, kind: z.enum(["root", "unit", "location"]) })
    .safeParse({ profile: formData.get("profile"), role: formData.get("role"), node: formData.get("node"), kind: formData.get("kind") });
  if (!parsed.success) return invalid;
  const { profile, role, node, kind } = parsed.data;
  return run(
    (db) =>
      db.rpc(
        "assign_role",
        kind === "location" ? { p_profile: profile, p_role: role, p_location: node } : { p_profile: profile, p_role: role, p_unit: node },
      ),
    "organisation.assignees.assigned",
  );
}

export async function revokeRole(assignment: string): Promise<OrgFormState> {
  if (!id.safeParse(assignment).success) return invalid;
  return run((db) => db.rpc("revoke_role", { p_assignment: assignment }), "organisation.assignees.revoked");
}
