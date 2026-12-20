import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Building2, ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatDateTime } from "@/lib/format";
import { listCompanies } from "./queries";

const FILTERS = ["alle", "aktiv", "gesperrt"] as const;

export async function CompanyList({ searchParams }: { searchParams: PageProps<"/plattform">["searchParams"] }) {
  const [params, t, companies] = await Promise.all([searchParams, getTranslations("platform.list"), listCompanies()]);
  const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";
  const filter = FILTERS.find((f) => f === params.status) ?? "alle";

  const shown = companies.filter(
    (c) =>
      (!q || c.name.toLowerCase().includes(q)) &&
      (filter === "alle" || (filter === "aktiv" ? c.status === "active" : c.status === "suspended")),
  );

  return (
    <div className="grid gap-4">
      <form className="flex flex-col gap-3 sm:flex-row sm:items-center" role="search">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
          <Input name="q" defaultValue={q} placeholder={t("search")} aria-label={t("search")} className="h-10 pl-9" />
          {filter !== "alle" ? <input type="hidden" name="status" value={filter} /> : null}
        </div>
        <nav aria-label={t("filter")} className="flex gap-1">
          {FILTERS.map((f) => {
            const href = `/plattform?${new URLSearchParams({ ...(q ? { q } : {}), ...(f !== "alle" ? { status: f } : {}) })}`;
            return (
              <Link
                key={f}
                href={href}
                aria-current={f === filter ? "page" : undefined}
                className={
                  f === filter
                    ? "rounded-md bg-brand-soft px-3 py-2 text-sm font-medium text-brand-strong"
                    : "rounded-md px-3 py-2 text-sm font-medium text-ink-muted hover:bg-surface-sunken"
                }
              >
                {t(`filters.${f}`)}
              </Link>
            );
          })}
        </nav>
      </form>

      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-line bg-surface-raised px-6 py-14 text-center">
          <Building2 className="size-6 text-ink-muted" />
          <p className="font-medium text-ink">{companies.length === 0 ? t("emptyAll") : t("empty")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface-raised shadow-raised">
          <table className="w-full text-sm">
            <thead className="hidden border-b border-line bg-surface-sunken text-left text-xs font-semibold text-ink-muted md:table-header-group">
              <tr>
                <th className="px-4 py-2.5">{t("columns.name")}</th>
                <th className="px-4 py-2.5">{t("columns.status")}</th>
                <th className="px-4 py-2.5 text-right">{t("columns.users")}</th>
                <th className="hidden px-4 py-2.5 lg:table-cell">{t("columns.admin")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("columns.support")}</th>
                <th className="hidden px-4 py-2.5 xl:table-cell">{t("columns.created")}</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((c) => {
                const href = `/plattform/mandanten/${c.id}`;
                // Jede Zelle ist selbst ein Link. Eine Klickfläche über die ganze Zeile (position: relative auf <tr>)
                // unterstützen nicht alle Browser; dort landete jeder Klick beim letzten Mandanten.
                const cell = (content: React.ReactNode, className = "") => (
                  <Link href={href} tabIndex={-1} aria-hidden className={`block md:px-4 md:py-3 ${className}`}>
                    {content}
                  </Link>
                );
                return (
                  <tr key={c.id} data-testid="company-row" className="flex flex-col gap-1 px-4 py-3 hover:bg-surface-sunken md:table-row md:p-0">
                    <td className="font-medium text-ink">
                      <Link href={href} className="block focus-visible:underline focus-visible:outline-none md:px-4 md:py-3">
                        {c.name}
                      </Link>
                    </td>
                    <td>{cell(<StatusBadge tone={c.status === "active" ? "success" : "danger"}>{t(`status.${c.status}`)}</StatusBadge>)}</td>
                    <td className="tabular text-ink-muted md:text-right">
                      {cell(
                        <>
                          <span className="md:hidden">{t("columns.users")}: </span>
                          {c.activeUsers}
                        </>,
                      )}
                    </td>
                    <td className="text-ink-muted md:hidden lg:table-cell lg:max-w-56">{cell(c.firstAdmin ?? "–", "truncate")}</td>
                    <td>
                      {cell(
                        c.grantUntil ? (
                          <StatusBadge tone="info">{t("grantUntil", { until: formatDateTime(c.grantUntil) })}</StatusBadge>
                        ) : (
                          <span className="text-ink-muted">–</span>
                        ),
                      )}
                    </td>
                    <td className="tabular text-ink-muted md:hidden xl:table-cell">{cell(formatDate(c.created_at))}</td>
                    <td className="hidden text-ink-muted md:table-cell">{cell(<ChevronRight className="size-4" />, "md:pr-3 md:pl-0")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
