import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { requireModule } from "@/lib/auth/session";
import { canAnywhere, isWithin } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { loadNodes, todayZurich } from "@/modules/mitarbeiter/queries";
import { scopeOptions, selectedScope } from "@/modules/scope/scope";
import { formatSpans, type LocationDay } from "./hours";
import { LocationsFilter } from "./locations-filter";
import { loadLocationDays } from "./queries";

type Search = { q?: string; status?: string };

/** Standortliste (E73): gefiltert nach Bereich, Suche und Status, mit Öffnungszeit heute. */
export async function LocationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const ctx = await requireModule("location.view");
  const t = await getTranslations();
  const params = await searchParams;
  const db = await createClient();

  const [{ data: locations }, nodes] = await Promise.all([
    db.from("locations").select("id, org_unit_id, name, short_code, city, canton, active").eq("company_id", ctx.companyId),
    loadNodes(db, ctx.companyId),
  ]);

  const scope = selectedScope(scopeOptions(ctx.assignments), ctx.user.scopeNodeId);
  const scopePath = scope && scope.kind !== "root" ? scope.path : null;
  const q = (params.q ?? "").trim().toLowerCase();
  const status = params.status === "inaktiv" ? "inaktiv" : "aktiv";

  const rows = (locations ?? [])
    .map((l) => ({ ...l, node: nodes.get(l.id), unit: nodes.get(l.org_unit_id) }))
    .filter((l) => (status === "aktiv" ? l.active : !l.active))
    .filter((l) => !scopePath || (l.node && isWithin(l.node.path, scopePath)))
    .filter((l) => !q || [l.name, l.short_code, l.city ?? ""].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.short_code.localeCompare(b.short_code, "de-CH"));

  const today = todayZurich();
  const todays = new Map<string, LocationDay | undefined>(
    await Promise.all(rows.map(async (l) => [l.id, (await loadLocationDays(db, l.id, today, today))[0]] as const)),
  );
  const todayText = (id: string) => {
    const d = todays.get(id);
    if (!d) return "–";
    if (d.isOpen) return formatSpans(d.spans) + (d.label ? ` · ${d.label}` : "");
    if (d.source === "none") return t("locations.preview.noHours");
    return d.label ? t("locations.closedWith", { label: d.label }) : t("locations.preview.closed");
  };

  const canCreate = !ctx.readOnly && canAnywhere(ctx.assignments, "location.manage");

  return (
    <>
      <PageHeader
        title={t("nav.locations")}
        description={t("locations.description")}
        actions={
          canCreate ? (
            <Button size="lg" nativeButton={false} render={<Link href="/organisation" />}>
              <Plus />
              {t("locations.new")}
            </Button>
          ) : null
        }
      />
      {canCreate ? <p className="-mt-3 mb-4 text-xs text-ink-muted">{t("locations.newHint")}</p> : null}

      <LocationsFilter q={params.q ?? ""} status={status} />

      <p className="mt-4 mb-2 text-sm text-ink-muted" data-testid="locations-count">
        {t("locations.count", { count: rows.length })}
        {scope && scopePath ? ` · ${scope.name}` : ""}
      </p>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface-raised p-6 text-sm text-ink-muted">{t("locations.empty")}</p>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-line bg-surface-raised shadow-raised md:block">
            <table className="w-full text-sm" data-testid="locations-table">
              <thead className="bg-surface-sunken text-left text-xs text-ink-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("locations.columns.code")}</th>
                  <th className="px-4 py-2 font-medium">{t("locations.columns.name")}</th>
                  <th className="px-4 py-2 font-medium">{t("locations.columns.place")}</th>
                  <th className="px-4 py-2 font-medium">{t("locations.columns.unit")}</th>
                  <th className="px-4 py-2 font-medium">{t("locations.columns.today")}</th>
                  <th className="px-4 py-2 font-medium">{t("locations.columns.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((l) => (
                  <tr key={l.id} className="hover:bg-surface-sunken/60">
                    <td className="px-4 py-2.5 font-medium text-ink-muted tabular-nums">{l.short_code}</td>
                    <td className="px-4 py-2.5">
                      <Link href={`/standorte/${l.id}`} className="font-medium text-ink hover:text-brand">
                        {l.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-ink-muted">{[l.city, l.canton].filter(Boolean).join(" · ")}</td>
                    <td className="px-4 py-2.5 text-ink-muted">{l.unit?.label ?? "–"}</td>
                    <td className="px-4 py-2.5 text-ink-muted tabular-nums" data-testid="today">
                      {todayText(l.id)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge tone={l.active ? "success" : "neutral"}>
                        {l.active ? t("organisation.active") : t("organisation.inactive")}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="grid gap-2 md:hidden" data-testid="locations-cards">
            {rows.map((l) => (
              <li key={l.id}>
                <Link href={`/standorte/${l.id}`} className="flex items-center gap-3 rounded-lg border border-line bg-surface-raised p-3 shadow-raised">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">
                      {l.short_code} · {l.name}
                    </p>
                    <p className="truncate text-xs text-ink-muted">{[l.city, l.canton].filter(Boolean).join(" · ")}</p>
                    <p className="mt-1 text-xs text-ink tabular-nums">
                      {t("locations.columns.today")}: {todayText(l.id)}
                    </p>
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
