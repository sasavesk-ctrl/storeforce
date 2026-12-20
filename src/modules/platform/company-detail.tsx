import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatDateTime } from "@/lib/format";
import { getCompanyDetail, grantIsActive } from "./queries";
import { CompanyStatusButton, RenameCompanyForm, RenewTempPasswordButton, StartSupportButton } from "./company-controls";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export async function CompanyDetail({ params }: { params: PageProps<"/plattform/mandanten/[id]">["params"] }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [detail, t] = await Promise.all([getCompanyDetail(id), getTranslations()]);
  if (!detail) notFound();
  const { company, admins, grants, sessions, activeUsers } = detail;
  const activeGrant = grants.find((g) => grantIsActive(g));

  return (
    <>
      <Link href="/plattform" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        {t("platform.detail.back")}
      </Link>
      <p className="mb-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">{t("platform.detail.eyebrow")}</p>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {company.name}
            <StatusBadge tone={company.status === "active" ? "success" : "danger"}>{t(`platform.list.status.${company.status}`)}</StatusBadge>
          </span>
        }
        description={t("platform.detail.meta", { created: formatDate(company.created_at), users: activeUsers })}
        actions={<CompanyStatusButton id={company.id} name={company.name} status={company.status} />}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title={t("platform.detail.admins")} description={t("platform.detail.adminsText")}>
          <ul className="divide-y divide-line">
            {admins.map((a) => (
              <li key={a.id} className="grid gap-2 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-ink">{a.full_name}</p>
                    <p className="text-sm text-ink-muted">{a.email}</p>
                  </div>
                  {a.lastSignInAt ? (
                    <span className="text-sm text-ink-muted">{t("platform.detail.lastSignIn", { at: formatDateTime(a.lastSignInAt) })}</span>
                  ) : (
                    <StatusBadge tone="warning">{t("platform.detail.neverSignedIn")}</StatusBadge>
                  )}
                </div>
                {!a.lastSignInAt ? (
                  <>
                    {a.temp_password_expires_at ? (
                      <p className="text-xs text-ink-muted">{t("platform.detail.tempExpires", { at: formatDateTime(a.temp_password_expires_at) })}</p>
                    ) : null}
                    <RenewTempPasswordButton companyId={company.id} profileId={a.id} />
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>

        <Section title={t("support.title")} description={t("platform.detail.supportText")}>
          {activeGrant ? (
            <div className="grid gap-3">
              <StatusBadge tone="info" className="w-fit">
                {t("platform.list.grantUntil", { until: formatDateTime(activeGrant.valid_until) })}
              </StatusBadge>
              {activeGrant.reason ? <p className="text-sm text-ink-muted">{t("support.reason")}: {activeGrant.reason}</p> : null}
              {company.status === "active" ? <StartSupportButton companyId={company.id} /> : null}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">{t("platform.detail.noGrant")}</p>
          )}
        </Section>

        <Section title={t("platform.detail.master")} description={t("platform.detail.masterText")}>
          <RenameCompanyForm id={company.id} name={company.name} />
        </Section>

        <Section title={t("support.history")}>
          <SupportHistory grants={grants} sessions={sessions} />
        </Section>
      </div>
    </>
  );
}

export async function SupportHistory({
  grants,
  sessions,
}: {
  grants: { id: string; valid_from: string; valid_until: string; reason: string | null; revoked_at: string | null; granted_by_name: string | null }[];
  sessions: { id: string; started_at: string; ended_at: string | null; adminName: string | null }[];
}) {
  const t = await getTranslations("support");
  const events = [
    ...grants.map((g) => ({
      at: g.valid_from,
      text: t("events.granted", { who: g.granted_by_name ?? "–", until: formatDateTime(g.valid_until) }),
    })),
    ...grants.filter((g) => g.revoked_at).map((g) => ({ at: g.revoked_at!, text: t("events.revoked") })),
    ...sessions.map((s) => ({
      at: s.started_at,
      text: s.ended_at
        ? t("events.session", { who: s.adminName ?? "–", end: formatDateTime(s.ended_at) })
        : t("events.sessionOpen", { who: s.adminName ?? "–" }),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  if (events.length === 0) return <p className="text-sm text-ink-muted">{t("noHistory")}</p>;
  return (
    <ol className="grid gap-2.5" data-testid="support-history">
      {events.map((e, i) => (
        <li key={i} className="grid grid-cols-[9.5rem_1fr] gap-3 text-sm">
          <span className="tabular text-ink-muted">{formatDateTime(e.at)}</span>
          <span className="text-ink">{e.text}</span>
        </li>
      ))}
    </ol>
  );
}
