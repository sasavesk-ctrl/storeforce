import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { requireModule } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { loadNodes } from "@/modules/mitarbeiter/queries";
import { hhmm } from "./plan";
import { TemplatesList, type TemplateRow } from "./templates-list";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const toRow = (x: { id: string; name: string; starts: string; ends: string; break_minutes: number; active: boolean }): TemplateRow => ({
  id: x.id,
  name: x.name,
  starts: hhmm(x.starts),
  ends: hhmm(x.ends),
  breakMinutes: x.break_minutes,
  active: x.active,
});

/** Vorlagen einer Filiale pflegen (E79); Unternehmensvorlagen nur lesen. */
export async function TemplatesPage({ searchParams }: { searchParams: Promise<{ filiale?: string }> }) {
  const ctx = await requireModule("plan.view");
  const t = await getTranslations();
  const { filiale } = await searchParams;
  if (!filiale || !/^[0-9a-f-]{36}$/i.test(filiale)) notFound();
  const db = await createClient();
  const [nodes, { data: templates }] = await Promise.all([
    loadNodes(db, ctx.companyId),
    db.from("shift_templates").select("id, location_id, name, starts, ends, break_minutes, active").or(`location_id.is.null,location_id.eq.${filiale}`).order("sort"),
  ]);
  const node = nodes.get(filiale);
  if (!node || node.kind !== "location" || !(ctx.readOnly || can(ctx.assignments, "plan.view", node.path))) notFound();
  const canEdit = !ctx.readOnly && can(ctx.assignments, "plan.edit", node.path);

  const company = (templates ?? []).filter((x) => !x.location_id).map(toRow);
  const local = (templates ?? []).filter((x) => x.location_id === filiale).map(toRow);

  return (
    <>
      <Link href={{ pathname: "/planung", query: { filiale } }} className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        {t("planning.templates.backToPlan")}
      </Link>
      <PageHeader title={t("planning.templates.title")} description={`${node.label} · ${t("planning.templates.description")}`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title={t("planning.templates.locationTitle")}>
          <TemplatesList rows={local} locationId={filiale} canEdit={canEdit} testId="location-templates" />
        </Section>
        <Section title={t("planning.templates.companyTitle")} description={t("planning.templates.companyHint")}>
          <TemplatesList rows={company} locationId={null} canEdit={false} testId="company-templates" />
        </Section>
      </div>
    </>
  );
}
