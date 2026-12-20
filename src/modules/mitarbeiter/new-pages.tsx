import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { getRoleLabels, requireModule } from "@/lib/auth/session";
import { assignableRoles, can, canAnywhere, ROLES, type Role } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { CreateAccountOnlyForm } from "./account-section";
import { EmployeeForm } from "./employee-form";
import { anchorOptions, loadNodes, nodesWhere } from "./queries";

async function BackLink() {
  const t = await getTranslations("employees");
  return (
    <Link href="/mitarbeiter" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand">
      <ArrowLeft className="size-4" />
      {t("backToList")}
    </Link>
  );
}

/** Mitarbeiter erfassen (Regionalleiter und höher, E15) */
export async function NewEmployeePage() {
  const ctx = await requireModule("employee.view");
  if (ctx.readOnly || !canAnywhere(ctx.assignments, "employee.manage")) redirect("/kein-zugriff");
  const t = await getTranslations();
  const db = await createClient();
  const [nodes, { data: company }] = await Promise.all([
    loadNodes(db, ctx.companyId),
    db.from("companies").select("weekly_hours").eq("id", ctx.companyId).single(),
  ]);
  return (
    <>
      <BackLink />
      <PageHeader title={t("employees.new")} description={t("employees.newDescription")} />
      <section className="max-w-3xl rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
        <EmployeeForm mode="create" anchors={anchorOptions(nodesWhere(nodes, ctx.assignments, "employee.manage"))} weeklyHours={Number(company?.weekly_hours ?? 42)} />
      </section>
    </>
  );
}

/** Konto ohne Mitarbeiter, z. B. Company Admin aus der IT (E67) */
export async function NewAccountOnlyPage() {
  const ctx = await requireModule("employee.view");
  if (ctx.readOnly || !canAnywhere(ctx.assignments, "account.manage")) redirect("/kein-zugriff");
  const t = await getTranslations();
  const db = await createClient();
  const [nodes, labels] = await Promise.all([loadNodes(db, ctx.companyId), getRoleLabels(ctx.companyId)]);
  const options = nodesWhere(nodes, ctx.assignments, "roles.assign")
    .filter((n) => can(ctx.assignments, "account.manage", n.path))
    .map((n) => ({
      value: `${n.kind === "location" ? "location" : "unit"}:${n.id}`,
      label: n.kind === "root" ? t("employees.roles.wholeCompany", { company: ctx.companyName }) : n.label,
      kind: n.kind,
      roles: assignableRoles(ctx.assignments, n.path, n.kind),
    }))
    .filter((n) => n.roles.length > 0)
    // Wurzel und Einheiten zuerst: Konten ohne Mitarbeiter sind meist Leitungsrollen
    .sort((a, b) => (a.kind === "location" ? 1 : 0) - (b.kind === "location" ? 1 : 0));
  const roleLabels = Object.fromEntries(ROLES.map((r: Role) => [r, labels[r] ?? t(`roles.${r}`)]));
  return (
    <>
      <BackLink />
      <PageHeader title={t("employees.newAccountOnly")} description={t("employees.newAccountOnlyDescription")} />
      <section className="max-w-3xl rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
        <CreateAccountOnlyForm nodes={options} roleLabels={roleLabels} />
      </section>
    </>
  );
}
