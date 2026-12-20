import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, CircleCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { getRoleLabels, requireModule } from "@/lib/auth/session";
import { assignableRoles, can, outranks, type Assignment, type NodeKind, type Role } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { AccountSection } from "./account-section";
import { EmployeeForm } from "./employee-form";
import { EmployeeStatusButton } from "./employee-status-button";
import { accountStatus, termHistory, type AccountStatus, type EmploymentKind } from "./people";
import { anchorOptions, loadNodes, nodesWhere, todayZurich, type OrgNodeInfo } from "./queries";
import { RolesSection, type RoleNodeOption, type RoleRow } from "./roles-section";
import { TermsSection } from "./terms-section";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

type ProfileRow = {
  id: string;
  email: string;
  full_name: string;
  status: string;
  must_change_password: boolean;
  temp_password_expires_at: string | null;
  invited_at: string | null;
};

/** Nur heute gültige Zuweisungen */
function activeNow<T extends { valid_from: string; valid_until: string | null }>(rows: T[]) {
  const now = Date.now();
  return rows.filter((a) => new Date(a.valid_from).getTime() <= now && (!a.valid_until || new Date(a.valid_until).getTime() > now));
}

function baseStatus(profile: ProfileRow | null, blockedByEmployee: boolean): string {
  if (!profile) return "unknown";
  if (profile.status !== "active" || blockedByEmployee) return "locked";
  if (profile.must_change_password && profile.invited_at) return "invited";
  if (profile.must_change_password) return "temp";
  return "active";
}

/** Darf ich dieses Konto verwalten? Spiegelt app.can_manage_account (die Datenbank prüft verbindlich). */
function mayManageAccount(
  me: { id: string; assignments: readonly Assignment[] },
  profileId: string,
  anchorPath: string | null,
  roles: { role: Role; path: string }[],
) {
  if (profileId === me.id) return false;
  if (anchorPath ? !can(me.assignments, "account.manage", anchorPath) : roles.length === 0) return false;
  return roles.every((r) => can(me.assignments, "account.manage", r.path) && outranks(me.assignments, r.path, r.role));
}

/** Detailseite einer Person: Mitarbeiter (Stammdaten, Anstellung, Konto, Rollen) oder nur Konto. */
export async function PersonPage({ id, created }: { id: string; created: boolean }) {
  const ctx = await requireModule("employee.view");
  const t = await getTranslations();
  const db = await createClient();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: employee } = await db.from("employees").select("*").eq("id", id).maybeSingle();
  let profileId = employee?.profile_id ?? null;
  if (!employee) {
    // Konto ohne Mitarbeiter (E67). Hat das Konto doch einen sichtbaren Mitarbeiter, dorthin.
    const { data: linked } = await db.from("employees").select("id").eq("profile_id", id).maybeSingle();
    if (linked) redirect(`/mitarbeiter/${linked.id}`);
    profileId = id;
  }

  const [nodes, labels, { data: company }, { data: terms }, { data: profile }, { data: assignments }] = await Promise.all([
    loadNodes(db, ctx.companyId),
    getRoleLabels(ctx.companyId),
    db.from("companies").select("weekly_hours").eq("id", ctx.companyId).single(),
    employee
      ? db.from("employment_terms").select("id, valid_from, kind, pensum_pct, min_hours_month, max_hours_month").eq("employee_id", employee.id)
      : Promise.resolve({ data: [] as never[] }),
    profileId
      ? db
          .from("profiles")
          .select("id, email, full_name, status, must_change_password, temp_password_expires_at, invited_at")
          .eq("id", profileId)
          .eq("company_id", ctx.companyId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    profileId
      ? db
          .from("role_assignments")
          .select("id, role, org_unit_id, location_id, valid_from, valid_until")
          .eq("profile_id", profileId)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] as never[] }),
  ]);
  if (!employee && !profile) notFound();

  const today = todayZurich();
  const weeklyHours = Number(company?.weekly_hours ?? 42);
  const roleName = (role: Role) => labels[role] ?? t(`roles.${role}`);
  const writable = !ctx.readOnly;
  const me = { id: ctx.user.id, assignments: ctx.assignments };

  const anchorNode: OrgNodeInfo | undefined = employee ? nodes.get(employee.location_id ?? employee.org_unit_id ?? "") : undefined;
  const anchorPath = anchorNode?.path ?? null;
  const canEdit = writable && !!employee && !!anchorPath && can(ctx.assignments, "employee.manage", anchorPath);
  const employeeActive = !!employee && employee.active && (!employee.exit_date || employee.exit_date >= today);

  // Rollen der Person
  const roles = activeNow(assignments ?? [])
    .map((a) => {
      const node = nodes.get(a.org_unit_id ?? a.location_id ?? "");
      return { ...a, role: a.role as Role, node };
    });
  const roleRows: RoleRow[] = roles.map((r) => ({
    id: r.id,
    role: r.role,
    roleLabel: roleName(r.role),
    nodeName: r.node ? (r.node.kind === "root" ? t("employees.roles.wholeCompany", { company: ctx.companyName }) : r.node.label) : "–",
    auto: r.role === "shop_employee",
    canRevoke: writable && !!r.node && r.role !== "shop_employee" && assignableRoles(ctx.assignments, r.node.path, r.node.kind).includes(r.role),
  }));
  const roleNodes: RoleNodeOption[] = writable
    ? nodesWhere(nodes, ctx.assignments, "roles.assign")
        .map((n) => ({
          value: n.id,
          nodeId: n.id,
          kind: n.kind as NodeKind,
          label: n.kind === "root" ? t("employees.roles.wholeCompany", { company: ctx.companyName }) : n.label,
          roles: assignableRoles(ctx.assignments, n.path, n.kind),
        }))
        .filter((n) => n.roles.length > 0)
    : [];
  const roleLabelMap = Object.fromEntries(
    (["company_admin", "sales_manager", "regional_manager", "shop_manager", "shop_employee"] as Role[]).map((r) => [r, roleName(r)]),
  );

  // Konto
  const blockedByEmployee = !!employee && !employeeActive;
  const status: AccountStatus = profile
    ? accountStatus(baseStatus(profile, blockedByEmployee), profile.temp_password_expires_at)
    : employee?.profile_id
      ? "unknown"
      : "none";
  const canManageAccount =
    writable &&
    !!profile &&
    mayManageAccount(
      me,
      profile.id,
      anchorPath,
      roles.filter((r) => r.node).map((r) => ({ role: r.role, path: r.node!.path })),
    );
  const canCreateAccount = writable && !!employee && !employee.profile_id && employeeActive && !!anchorPath && can(ctx.assignments, "account.manage", anchorPath);

  const name = employee ? `${employee.first_name} ${employee.last_name}` : profile!.full_name;
  const anchorLabel = anchorNode ? (anchorNode.kind === "location" ? anchorNode.label : t("employees.poolAt", { name: anchorNode.name })) : null;
  const employeeStatus = !employee
    ? null
    : !employee.active
      ? { tone: "danger" as const, label: t("employees.status.deactivated") }
      : employee.exit_date && employee.exit_date < today
        ? { tone: "neutral" as const, label: t("employees.status.exited") }
        : { tone: "success" as const, label: t("employees.status.active") };

  // Verankerung: eigene Knoten, an denen ich verwalten darf, plus die aktuelle (auch wenn inaktiv)
  const anchors = anchorOptions(nodesWhere(nodes, ctx.assignments, "employee.manage"));
  const currentAnchor = employee ? `${employee.location_id ? "location" : "unit"}:${employee.location_id ?? employee.org_unit_id}` : undefined;
  if (anchorNode && currentAnchor && !anchors.some((a) => a.value === currentAnchor)) {
    anchors.unshift({ value: currentAnchor, label: anchorNode.label, group: anchorNode.kind === "location" ? "location" : "pool" });
  }

  return (
    <>
      <Link href="/mitarbeiter" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand">
        <ArrowLeft className="size-4" />
        {t("employees.backToList")}
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span data-testid="person-name">{name}</span>
            {employeeStatus ? <StatusBadge tone={employeeStatus.tone}>{employeeStatus.label}</StatusBadge> : null}
          </span>
        }
        description={employee ? (anchorLabel ?? undefined) : t("employees.accountOnlyDescription")}
        actions={
          canEdit && employee ? <EmployeeStatusButton employeeId={employee.id} active={employee.active} hasAccount={!!employee.profile_id} /> : null
        }
      />

      {created ? (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-success bg-success-soft px-4 py-3 text-sm text-ink">
          <CircleCheck className="size-4 text-success" />
          {t("employees.createdHint")}
        </p>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-5">
          {employee ? (
            <>
              <Section title={t("employees.detail.master")}>
                <EmployeeForm
                  mode="edit"
                  readOnly={!canEdit}
                  anchors={anchors}
                  weeklyHours={weeklyHours}
                  initial={{
                    employee: employee.id,
                    firstName: employee.first_name,
                    lastName: employee.last_name,
                    personnelNumber: employee.personnel_number ?? "",
                    email: employee.email ?? "",
                    phone: employee.phone ?? "",
                    entryDate: employee.entry_date,
                    exitDate: employee.exit_date ?? "",
                    anchor: currentAnchor ?? "",
                  }}
                />
              </Section>
              <Section title={t("employees.detail.employment")} description={t("employees.terms.description", { hours: weeklyHours })}>
                <TermsSection
                  employeeId={employee.id}
                  canEdit={canEdit}
                  weeklyHours={weeklyHours}
                  terms={termHistory(
                    (terms ?? []).map((x) => ({
                      id: x.id,
                      validFrom: x.valid_from,
                      kind: x.kind as EmploymentKind,
                      pensum: x.pensum_pct === null ? null : Number(x.pensum_pct),
                      minHours: x.min_hours_month === null ? null : Number(x.min_hours_month),
                      maxHours: x.max_hours_month === null ? null : Number(x.max_hours_month),
                    })),
                    today,
                  )}
                />
              </Section>
            </>
          ) : null}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-5">
          <Section title={t("employees.detail.account")}>
            <AccountSection
              employeeId={employee?.id ?? null}
              suggestedEmail={employee?.email ?? null}
              canCreate={canCreateAccount}
              emptyText={employee?.profile_id ? t("employees.account.hidden") : t("employees.account.noneYet")}
              account={
                profile
                  ? {
                      profileId: profile.id,
                      email: profile.email,
                      status,
                      canManage: canManageAccount,
                      canLock: canManageAccount && !blockedByEmployee,
                    }
                  : null
              }
            />
          </Section>
          <Section title={t("employees.detail.roles")} description={t("employees.roles.description")}>
            <RolesSection profileId={profile?.id ?? null} rows={roleRows} nodes={profile ? roleNodes : []} roleLabels={roleLabelMap} />
          </Section>
        </div>
      </div>
    </>
  );
}
