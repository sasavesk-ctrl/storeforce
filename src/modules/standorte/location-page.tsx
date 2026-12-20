import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Network } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { requireModule } from "@/lib/auth/session";
import { can, canSeeModule } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { loadNodes, todayZurich } from "@/modules/mitarbeiter/queries";
import { DaysPreview } from "./days-preview";
import { DetailsForm } from "./details-form";
import { ExceptionsSection, type ExceptionRow } from "./exceptions-section";
import { HolidaysSection, type HolidayRow } from "./holidays-section";
import { HoursSection } from "./hours-section";
import { addDays, isoWeekday, setHistory, weekFromRows, type Span } from "./hours";
import { dayNamesFrom, loadLocationDays } from "./queries";

function Section({ title, description, children, testId }: { title: string; description?: string; children: React.ReactNode; testId?: string }) {
  return (
    <section className="min-w-0 rounded-lg border border-line bg-surface-raised p-5 shadow-raised" data-testid={testId}>
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const spansOf = (rows: { starts: string; ends: string }[] | null) =>
  [...(rows ?? [])].sort((a, b) => a.starts.localeCompare(b.starts)).map((h) => [h.starts.slice(0, 5), h.ends.slice(0, 5)] as Span);

/** Detailseite eines Standorts (Etappe 4): Vorschau, Stammdaten, Öffnungszeiten, Ausnahmen, Feiertage. */
export async function LocationPage({ id, year: yearParam }: { id: string; year?: string }) {
  const ctx = await requireModule("location.view");
  const t = await getTranslations();
  const db = await createClient();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: location } = await db
    .from("locations")
    .select("id, org_unit_id, name, short_code, street, postal_code, city, canton, lead_minutes, trail_minutes, active")
    .eq("id", id)
    .maybeSingle();
  if (!location) notFound();

  const today = todayZurich();
  const thisYear = Number(today.slice(0, 4));
  const parsedYear = Number(yearParam);
  const year = Number.isInteger(parsedYear) && parsedYear >= thisYear - 5 && parsedYear <= thisYear + 5 ? parsedYear : thisYear;

  const [nodes, { data: sets }, { data: exceptions }, preview, { data: holidays }] = await Promise.all([
    loadNodes(db, ctx.companyId),
    db.from("opening_hour_sets").select("id, valid_from, opening_hours(weekday, starts, ends)").eq("location_id", id),
    db
      .from("location_exceptions")
      .select("id, date_from, date_to, kind, label, is_holiday, holiday_key, location_exception_hours(starts, ends)")
      .eq("location_id", id)
      .order("date_from"),
    loadLocationDays(db, id, today, addDays(today, 13)),
    db.rpc("canton_holidays", { p_canton: location.canton, p_year: year }),
  ]);

  const node = nodes.get(id);
  const unit = nodes.get(location.org_unit_id);
  const canEdit = !ctx.readOnly && !!node && can(ctx.assignments, "location.edit", node.path);
  const canOrg = canSeeModule("org.view", ctx.assignments, ctx.readOnly);
  const shortDays = dayNamesFrom(t);
  const longDays = dayNamesFrom(t, "long");

  const hourSets = setHistory(
    (sets ?? []).map((s) => ({ id: s.id, validFrom: s.valid_from, week: weekFromRows(s.opening_hours ?? []) })),
    today,
  );

  const manual = (exceptions ?? []).filter((e) => !e.holiday_key);
  const exceptionRows: ExceptionRow[] = manual.map((e) => ({
    id: e.id,
    dateFrom: e.date_from,
    dateTo: e.date_to,
    kind: e.kind === "hours" ? "hours" : "closed",
    label: e.label,
    isHoliday: e.is_holiday,
    spans: spansOf(e.location_exception_hours),
    past: e.date_to < today,
  }));

  const choices = new Map((exceptions ?? []).filter((e) => e.holiday_key).map((e) => [`${e.holiday_key}|${e.date_from}`, e]));
  const holidayRows: HolidayRow[] = (holidays ?? [])
    .filter((h) => h.day)
    .map((h) => {
      const choice = choices.get(`${h.holiday_key}|${h.day}`);
      const covering = manual.find((e) => e.date_from <= h.day && e.date_to >= h.day);
      return {
        key: h.holiday_key,
        name: h.name,
        day: h.day,
        weekday: longDays[isoWeekday(h.day)],
        choice: choice ? (choice.kind === "hours" ? "hours" : "regular") : "closed",
        spans: choice ? spansOf(choice.location_exception_hours) : [],
        coveredBy: covering?.label ?? null,
      };
    });

  const address = [location.street, [location.postal_code, location.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");

  return (
    <>
      <Link href="/standorte" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        {t("locations.backToList")}
      </Link>
      <PageHeader
        title={location.name}
        description={[location.short_code, address || null, t(`cantons.${location.canton}`)].filter(Boolean).join(" · ")}
        actions={
          canOrg ? (
            <Button variant="outline" size="lg" nativeButton={false} render={<Link href={{ pathname: "/organisation", query: { knoten: id } }} />}>
              <Network />
              {t("locations.openInOrganisation")}
            </Button>
          ) : null
        }
      />
      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        <StatusBadge tone={location.active ? "success" : "neutral"}>
          {location.active ? t("organisation.active") : t("organisation.inactive")}
        </StatusBadge>
        {unit ? <span>{t("locations.inUnit", { unit: unit.label })}</span> : null}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <Section title={t("locations.preview.title")} description={t("locations.preview.description")} testId="preview">
          <DaysPreview days={preview} dayNames={shortDays} today={today} />
        </Section>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-5">
            <Section title={t("locations.sections.details")}>
              <DetailsForm
                readOnly={!canEdit}
                location={{
                  id: location.id,
                  name: location.name,
                  shortCode: location.short_code,
                  street: location.street,
                  postalCode: location.postal_code,
                  city: location.city,
                  canton: location.canton,
                  leadMinutes: location.lead_minutes,
                  trailMinutes: location.trail_minutes,
                }}
              />
            </Section>
            <Section title={t("locations.sections.hours")} description={t("locations.hours.description")}>
              <HoursSection locationId={id} sets={hourSets} canEdit={canEdit} dayNames={longDays} />
            </Section>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-5">
            <Section title={t("locations.sections.exceptions")} description={t("locations.exceptions.description")}>
              <ExceptionsSection locationId={id} rows={exceptionRows} canEdit={canEdit} />
            </Section>
            <Section title={t("locations.sections.holidays")}>
              <HolidaysSection
                locationId={id}
                year={year}
                cantonName={t(`cantons.${location.canton}`)}
                rows={holidayRows}
                canEdit={canEdit}
              />
            </Section>
          </div>
        </div>
      </div>
    </>
  );
}
