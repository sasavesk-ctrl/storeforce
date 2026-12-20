import { getTranslations } from "next-intl/server";
import { Eye } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { getRoleLabels, requireCompanyAdminContext } from "@/lib/auth/session";
import { ROLES } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { logoUrl } from "@/lib/logo";
import { hhmm } from "@/modules/planung/plan";
import { TemplatesList } from "@/modules/planung/templates-list";
import { CompanyNameForm, GrantSupportForm, LogoForm, PlanningRulesForm, RevokeSupportButton, WeeklyHoursForm } from "./admin-forms";
import { LevelTypesForm, RoleLabelsForm } from "./structure-forms";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export async function AdministrationPage() {
  const ctx = await requireCompanyAdminContext();
  const t = await getTranslations();
  const supabase = await createClient();

  const [{ data: grants }, { data: sessions }, url, { data: levelTypes }, labels, { data: company }, { data: templates }] = await Promise.all([
    supabase
      .from("support_grants")
      .select("id, valid_from, valid_until, reason, revoked_at, granted_by:profiles!support_grants_granted_by_fkey(full_name)")
      .eq("company_id", ctx.companyId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("support_sessions")
      .select("id, started_at, ended_at")
      .eq("company_id", ctx.companyId)
      .order("started_at", { ascending: false })
      .limit(20),
    logoUrl(ctx.logoPath),
    supabase.from("level_types").select("id, name, active").eq("company_id", ctx.companyId).order("sort"),
    getRoleLabels(ctx.companyId),
    supabase
      .from("companies")
      .select("weekly_hours, rest_hours, max_consecutive_days, max_weekly_hours, hours_deviation_pct")
      .eq("id", ctx.companyId)
      .single(),
    supabase.from("shift_templates").select("id, name, starts, ends, break_minutes, active").eq("company_id", ctx.companyId).is("location_id", null).order("sort"),
  ]);
  const weeklyHours = Number(company?.weekly_hours ?? 42);

  const now = new Date();
  const active = (grants ?? []).find((g) => !g.revoked_at && new Date(g.valid_from) <= now && new Date(g.valid_until) > now);

  const events = [
    ...(grants ?? []).map((g) => ({
      at: g.valid_from,
      text: t("support.events.granted", { who: g.granted_by?.full_name ?? "–", until: formatDateTime(g.valid_until) }),
    })),
    ...(grants ?? []).filter((g) => g.revoked_at).map((g) => ({ at: g.revoked_at!, text: t("support.events.revoked") })),
    ...(sessions ?? []).map((s) => ({
      at: s.started_at,
      text: s.ended_at
        ? t("support.events.session", { who: t("support.platformTeam"), end: formatDateTime(s.ended_at) })
        : t("support.events.sessionOpen", { who: t("support.platformTeam") }),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <>
      <PageHeader title={t("nav.administration")} description={t("modules.administration")} />
      {ctx.readOnly ? (
        <p className="mb-5 flex items-center gap-2 text-sm text-ink-muted">
          <Eye className="size-4" />
          {t("support.readOnlyHint")}
        </p>
      ) : null}
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title={t("administration.company.title")}>
          <div className="grid gap-6">
            <CompanyNameForm name={ctx.companyName} readOnly={ctx.readOnly} />
            <WeeklyHoursForm hours={weeklyHours} readOnly={ctx.readOnly} />
            <div className="grid gap-1.5">
              <p className="text-sm font-medium text-ink">{t("administration.logo.title")}</p>
              <LogoForm logoUrl={url} readOnly={ctx.readOnly} />
            </div>
          </div>
        </Section>

        <Section title={t("support.title")} description={t("support.explain")}>
          {active ? (
            <div className="grid gap-3">
              <StatusBadge tone="info" className="w-fit">
                {t("support.activeUntil", { until: formatDateTime(active.valid_until) })}
              </StatusBadge>
              {active.reason ? <p className="text-sm text-ink-muted">{t("support.reason")}: {active.reason}</p> : null}
              {ctx.readOnly ? null : (
                <div>
                  <RevokeSupportButton grantId={active.id} />
                </div>
              )}
            </div>
          ) : ctx.readOnly ? null : (
            <GrantSupportForm />
          )}
        </Section>

        <Section title={t("support.history")}>
          {events.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("support.noHistory")}</p>
          ) : (
            <ol className="grid gap-2.5" data-testid="support-history">
              {events.map((e, i) => (
                <li key={i} className="grid grid-cols-[9.5rem_1fr] gap-3 text-sm">
                  <span className="tabular text-ink-muted">{formatDateTime(e.at)}</span>
                  <span className="text-ink">{e.text}</span>
                </li>
              ))}
            </ol>
          )}
        </Section>

        <Section title={t("administration.levelTypes.title")} description={t("administration.levelTypes.description")}>
          <LevelTypesForm items={levelTypes ?? []} readOnly={ctx.readOnly} />
        </Section>

        <Section title={t("administration.roleLabels.title")} description={t("administration.roleLabels.description")}>
          <RoleLabelsForm
            roles={ROLES.map((role) => ({ role, label: labels[role] ?? "", fallback: t(`roles.${role}`) }))}
            readOnly={ctx.readOnly}
          />
        </Section>

        <Section title={t("administration.planningRules.title")} description={t("administration.planningRules.description")}>
          <PlanningRulesForm
            readOnly={ctx.readOnly}
            rules={{
              restHours: Number(company?.rest_hours ?? 11),
              maxDays: company?.max_consecutive_days ?? 6,
              maxWeeklyHours: Number(company?.max_weekly_hours ?? 50),
              deviationPct: company?.hours_deviation_pct ?? 10,
            }}
          />
        </Section>

        <Section title={t("planning.templates.companyTitle")} description={t("planning.templates.description")}>
          <TemplatesList
            rows={(templates ?? []).map((x) => ({
              id: x.id,
              name: x.name,
              starts: hhmm(x.starts),
              ends: hhmm(x.ends),
              breakMinutes: x.break_minutes,
              active: x.active,
            }))}
            locationId={null}
            canEdit={!ctx.readOnly}
            testId="company-templates"
          />
        </Section>

        <Section title={t("administration.more.title")}>
          <p className="text-sm text-ink-muted">{t("administration.more.text")}</p>
        </Section>
      </div>
    </>
  );
}
