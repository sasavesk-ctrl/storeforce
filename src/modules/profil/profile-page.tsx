import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { getRoleLabels, requireCompanyContext } from "@/lib/auth/session";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import type { Role } from "@/lib/auth/roles";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { currentTerm, weeklyTarget, type EmploymentKind } from "@/modules/mitarbeiter/people";
import { todayZurich } from "@/modules/mitarbeiter/queries";
import { ChangePasswordForm } from "./change-password-form";

function Row({ label, value, testId }: { label: string; value: React.ReactNode; testId?: string }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="text-sm text-ink" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

/** Mein Profil (Block 3, 5): eigene Daten lesen, eigenes Passwort ändern. */
export async function ProfilePage() {
  const ctx = await requireCompanyContext();
  const t = await getTranslations();
  const db = await createClient();
  const user = ctx.user;

  const [{ data: employee }, labels, { data: company }] = await Promise.all([
    db
      .from("employees")
      .select("id, first_name, last_name, personnel_number, email, phone, entry_date, exit_date, location_id, org_unit_id, locations(name, short_code), org_units(name), employment_terms(id, valid_from, kind, pensum_pct, min_hours_month, max_hours_month)")
      .eq("profile_id", user.id)
      .maybeSingle(),
    getRoleLabels(ctx.companyId),
    db.from("companies").select("weekly_hours").eq("id", ctx.companyId).single(),
  ]);

  const term = employee
    ? currentTerm(
        employee.employment_terms.map((x) => ({
          id: x.id,
          validFrom: x.valid_from,
          kind: x.kind as EmploymentKind,
          pensum: x.pensum_pct === null ? null : Number(x.pensum_pct),
          minHours: x.min_hours_month === null ? null : Number(x.min_hours_month),
          maxHours: x.max_hours_month === null ? null : Number(x.max_hours_month),
        })),
        todayZurich(),
      )
    : null;
  // Eigene Verankerung ist immer lesbar (auch für Shop-Mitarbeiter ohne Sicht auf den Baum)
  const anchorLabel = employee?.locations
    ? `${employee.locations.short_code} · ${employee.locations.name}`
    : employee?.org_units
      ? t("employees.poolAt", { name: employee.org_units.name })
      : "–";
  const weeklyHours = Number(company?.weekly_hours ?? 42);
  const roles = [...new Set(ctx.assignments.map((a) => a.role))].map((r: Role) => labels[r] ?? t(`roles.${r}`));

  return (
    <>
      <PageHeader title={t("profile.title")} description={t("profile.description")} />
      <div className="grid max-w-3xl gap-5">
        <section className="rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
          <h2 className="text-base font-semibold text-ink">{t("profile.data")}</h2>
          <dl className="mt-4 grid gap-3">
            <Row label={t("profile.name")} value={user.fullName} testId="profile-name" />
            <Row label={t("profile.loginEmail")} value={user.email} />
            <Row label={t("profile.roles")} value={roles.length ? roles.join(", ") : "–"} />
            {employee ? (
              <>
                <Row label={t("employees.fields.personnelNumber")} value={employee.personnel_number ?? "–"} />
                <Row
                  label={t("employees.fields.anchor")}
                  value={anchorLabel}
                />
                <Row
                  label={t("profile.employment")}
                  testId="profile-employment"
                  value={
                    term?.kind === "salaried" && term.pensum !== null
                      ? t("employees.weeklyTarget", { pensum: term.pensum, hours: weeklyTarget(term.pensum, weeklyHours) })
                      : term
                        ? t("employees.kind.hourly")
                        : "–"
                  }
                />
                <Row label={t("employees.fields.entryDate")} value={formatDate(employee.entry_date)} />
                {employee.exit_date ? <Row label={t("employees.fields.exitDate")} value={formatDate(employee.exit_date)} /> : null}
                <Row label={t("employees.fields.phone")} value={employee.phone ?? "–"} />
              </>
            ) : (
              <p className="text-sm text-ink-muted">{t("profile.noEmployee")}</p>
            )}
          </dl>
          <p className="mt-4 text-xs text-ink-muted">{t("profile.changeHint")}</p>
        </section>
        {ctx.readOnly ? null : (
          <section className="rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
            <h2 className="text-base font-semibold text-ink">{t("profile.password.title")}</h2>
            <div className="mt-4">
              <ChangePasswordForm email={user.email} min={MIN_PASSWORD_LENGTH} />
            </div>
          </section>
        )}
      </div>
    </>
  );
}
