import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Plus, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { requireModule } from "@/lib/auth/session";
import { canAnywhere } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { scopeOptions, selectedScope } from "@/modules/scope/scope";
import { filterPeople, type AccountStatus } from "./people";
import { PeopleFilter } from "./people-filter";
import { loadNodes } from "./queries";
import { ACCOUNT_TONE } from "./tones";

type Search = { q?: string; art?: string; status?: string };

function formatPensum(t: (key: string, values?: Record<string, string | number>) => string, kind: string | null, pensum: number | null) {
  if (kind === "salaried" && pensum !== null) return t("employees.pensumValue", { pensum });
  if (kind === "hourly") return t("employees.kind.hourly");
  return "–";
}

/** Personenliste (E67): Mitarbeiter und Konten ohne Mitarbeiter, gefiltert nach Bereich. */
export async function PeoplePage({ searchParams }: { searchParams: Promise<Search> }) {
  const ctx = await requireModule("employee.view");
  const t = await getTranslations();
  const params = await searchParams;
  const db = await createClient();

  const [{ data, error }, nodes] = await Promise.all([db.rpc("people_overview", { p_company: ctx.companyId }), loadNodes(db, ctx.companyId)]);
  if (error) console.error("Personenliste laden fehlgeschlagen", error.message);

  const scope = selectedScope(scopeOptions(ctx.assignments), ctx.user.scopeNodeId);
  const scopePath = scope && scope.kind !== "root" ? scope.path : null;
  const rows = filterPeople(
    (data ?? []).map((r) => ({
      ...r,
      employeeId: r.employee_id,
      profileId: r.profile_id,
      name: r.display_name,
      sortName: r.last_name ? `${r.last_name} ${r.first_name}` : r.display_name,
      personnelNumber: r.personnel_number,
      anchorPath: r.anchor_path,
      active: r.employee_active,
    })),
    { q: params.q, art: params.art, status: params.status, scopePath },
  );

  const anchorName = (r: (typeof rows)[number]) => {
    const n = nodes.get(r.location_id ?? r.org_unit_id ?? "");
    if (!n) return r.employeeId ? "–" : t("employees.accountOnly");
    return n.kind === "location" ? n.label : t("employees.poolAt", { name: n.name });
  };
  const status = (s: string) => (["none", "invited", "temp", "active", "locked"].includes(s) ? (s as AccountStatus) : "unknown");

  const canCreate = !ctx.readOnly && canAnywhere(ctx.assignments, "employee.manage");
  const canAccount = !ctx.readOnly && canAnywhere(ctx.assignments, "account.manage");

  return (
    <>
      <PageHeader
        title={t("nav.employees")}
        description={t("employees.description")}
        actions={
          <>
            {canAccount ? (
              <Button variant="outline" size="lg" nativeButton={false} render={<Link href="/mitarbeiter/konto-neu" />}>
                <UserPlus />
                {t("employees.newAccountOnly")}
              </Button>
            ) : null}
            {canCreate ? (
              <Button size="lg" nativeButton={false} render={<Link href="/mitarbeiter/neu" />}>
                <Plus />
                {t("employees.new")}
              </Button>
            ) : null}
          </>
        }
      />

      <PeopleFilter q={params.q ?? ""} art={params.art ?? "alle"} status={params.status ?? "aktiv"} />

      <p className="mt-4 mb-2 text-sm text-ink-muted" data-testid="people-count">
        {t("employees.count", { count: rows.length })}
        {scope && scopePath ? ` · ${scope.name}` : ""}
      </p>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface-raised p-6 text-sm text-ink-muted">{t("employees.empty")}</p>
      ) : (
        <>
          {/* Desktop: Tabelle */}
          <div className="hidden overflow-hidden rounded-lg border border-line bg-surface-raised shadow-raised md:block">
            <table className="w-full text-sm" data-testid="people-table">
              <thead className="bg-surface-sunken text-left text-xs text-ink-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("employees.columns.name")}</th>
                  <th className="px-4 py-2 font-medium">{t("employees.columns.number")}</th>
                  <th className="px-4 py-2 font-medium">{t("employees.columns.anchor")}</th>
                  <th className="px-4 py-2 font-medium">{t("employees.columns.employment")}</th>
                  <th className="px-4 py-2 font-medium">{t("employees.columns.account")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.employeeId ?? r.profileId} className="hover:bg-surface-sunken/60">
                    <td className="px-4 py-2.5">
                      <Link href={`/mitarbeiter/${r.employeeId ?? r.profileId}`} className="font-medium text-ink hover:text-brand">
                        {r.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-ink-muted tabular-nums">{r.personnelNumber ?? "–"}</td>
                    <td className="px-4 py-2.5 text-ink-muted">{anchorName(r)}</td>
                    <td className="px-4 py-2.5 text-ink-muted tabular-nums">{formatPensum(t, r.term_kind, r.pensum_pct)}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge tone={ACCOUNT_TONE[status(r.account_status)]}>{t(`employees.accountStatus.${status(r.account_status)}`)}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Smartphone: Karten */}
          <ul className="grid gap-2 md:hidden" data-testid="people-cards">
            {rows.map((r) => (
              <li key={r.employeeId ?? r.profileId}>
                <Link
                  href={`/mitarbeiter/${r.employeeId ?? r.profileId}`}
                  className="flex items-center gap-3 rounded-lg border border-line bg-surface-raised p-3 shadow-raised"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{r.name}</p>
                    <p className="truncate text-xs text-ink-muted">
                      {anchorName(r)} · {formatPensum(t, r.term_kind, r.pensum_pct)}
                    </p>
                    <StatusBadge className="mt-1.5" tone={ACCOUNT_TONE[status(r.account_status)]}>
                      {t(`employees.accountStatus.${status(r.account_status)}`)}
                    </StatusBadge>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
