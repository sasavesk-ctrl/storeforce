import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Network, Store } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { getRoleLabels, requireModule } from "@/lib/auth/session";
import { assignableRoles, can, canSeeModule, isWithin, nodeLabel, type Role } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { scopeOptions, selectedScope } from "@/modules/scope/scope";
import { Assignees, type AssigneeRow } from "./assignees";
import { NodeActions } from "./node-actions";
import { OrgTree } from "./org-tree";
import { activeChildren, ancestry, buildTree, moveTargets, subtreeStats, withoutInactive, type OrgNode } from "./tree";

type Search = { knoten?: string; inaktiv?: string };

/** Nur heute gültige Zuweisungen */
function activeNow<T extends { valid_from: string; valid_until: string | null }>(rows: T[]) {
  const now = Date.now();
  return rows.filter((a) => new Date(a.valid_from).getTime() <= now && (!a.valid_until || new Date(a.valid_until).getTime() > now));
}

/** Modul Organisation (Etappe 2): Baum links, Details des gewählten Knotens rechts. */
export async function OrganisationPage({ searchParams }: { searchParams: Promise<Search> }) {
  const ctx = await requireModule("org.view");
  const t = await getTranslations();
  const params = await searchParams;
  const showInactive = params.inaktiv === "1";
  const supabase = await createClient();

  const [{ data: units }, { data: locations }, { data: levelTypes }, { data: assignments }, { data: profiles }, labels] = await Promise.all([
    supabase.from("org_units").select("id, parent_id, name, path, active, level_type_id").eq("company_id", ctx.companyId),
    supabase.from("locations").select("id, org_unit_id, name, short_code, active").eq("company_id", ctx.companyId),
    supabase.from("level_types").select("id, name, active, sort").eq("company_id", ctx.companyId).order("sort"),
    supabase
      .from("role_assignments")
      .select("id, role, org_unit_id, location_id, profile_id, valid_from, valid_until, profiles!role_assignments_profile_id_fkey(full_name, email)")
      .eq("company_id", ctx.companyId)
      .is("deleted_at", null),
    supabase.from("profiles").select("id, full_name, email").eq("company_id", ctx.companyId).eq("status", "active").order("full_name"),
    getRoleLabels(ctx.companyId),
  ]);

  const { roots, byId } = buildTree((units ?? []).map((u) => ({ ...u, path: String(u.path) })), locations ?? []);
  const visibleRoots = showInactive ? roots : withoutInactive(roots);
  const levelNames = new Map((levelTypes ?? []).map((l) => [l.id, l.name]));
  const roleName = (role: Role) => labels[role] ?? t(`roles.${role}`);

  // Gewählter Knoten: aus der Adresse, sonst der Bereich aus dem Bereichswähler, sonst die oberste Ebene
  const scope = selectedScope(scopeOptions(ctx.assignments), ctx.user.scopeNodeId);
  const selected = byId.get(params.knoten ?? "") ?? (scope ? byId.get(scope.nodeId) : undefined) ?? visibleRoots[0];

  const assignmentRows = activeNow(assignments ?? [])
    .map((a) => {
      const nodeId = a.org_unit_id ?? a.location_id!;
      const node = byId.get(nodeId);
      return {
        id: a.id,
        role: a.role as Role,
        nodeId,
        nodePath: node?.path ?? (a.location_id ? nodeLabel(a.location_id) : ""),
        nodeName: node?.name ?? "",
        person: a.profiles?.full_name ?? null,
        email: a.profiles?.email ?? null,
      };
    });

  const header = <PageHeader title={t("nav.organisation")} description={t("organisation.description")} />;
  if (!selected) {
    return (
      <>
        {header}
        <p className="text-sm text-ink-muted">{t("organisation.empty")}</p>
      </>
    );
  }

  const writable = !ctx.readOnly;
  const canManage = writable && can(ctx.assignments, selected.kind === "location" ? "location.manage" : "org.manage", selected.path);
  const canAddLocation = writable && selected.kind !== "location" && can(ctx.assignments, "location.manage", selected.path);
  const roles = writable ? assignableRoles(ctx.assignments, selected.path, selected.kind) : [];
  const chain = ancestry(byId, selected.id);
  const stats = subtreeStats(selected, assignmentRows.map((a) => a.nodePath));
  const blockers = activeChildren(selected);
  const targets =
    canManage && selected.kind !== "root"
      ? moveTargets(byId, selected, (target) =>
          can(ctx.assignments, selected.kind === "location" ? "location.manage" : "org.manage", target.path),
        ).map((x) => ({ id: x.node.id, label: x.label }))
      : [];

  const toRow = (a: (typeof assignmentRows)[number]): AssigneeRow => ({
    id: a.id,
    role: roleName(a.role),
    person: a.person!,
    email: a.email,
    nodeName: a.nodeName,
    canRevoke: writable && a.nodeId === selected.id && assignableRoles(ctx.assignments, a.nodePath, selected.kind).includes(a.role),
  });
  const direct = assignmentRows.filter((a) => a.nodeId === selected.id && a.person).map(toRow);
  const inherited = assignmentRows
    .filter((a) => a.nodeId !== selected.id && a.person && a.nodePath && isWithin(selected.path, a.nodePath))
    .sort((a, b) => a.nodePath.length - b.nodePath.length)
    .map(toRow);
  // Zuständige sieht, wer Rollen vergibt, sowie Support und Company Admin
  const showAssignees = ctx.readOnly || ctx.assignments.some((a) => a.role !== "shop_manager" && a.role !== "shop_employee");

  const typeLabel =
    selected.kind === "location"
      ? t("organisation.location")
      : selected.kind === "root"
        ? t("organisation.company")
        : (selected.levelTypeId && levelNames.get(selected.levelTypeId)) || t("organisation.unit");

  return (
    <>
      {header}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
        <section aria-label={t("organisation.treeTitle")} className="rounded-lg border border-line bg-surface-raised p-3 shadow-raised xl:self-start">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-semibold text-ink">{t("organisation.treeTitle")}</h2>
            <Link
              href={{ pathname: "/organisation", query: { knoten: selected.id, ...(showInactive ? {} : { inaktiv: "1" }) } }}
              className="text-xs font-medium text-brand hover:underline"
            >
              {showInactive ? t("organisation.hideInactive") : t("organisation.showInactive")}
            </Link>
          </div>
          <OrgTree
            key={chain.map((n) => n.id).join("/")}
            roots={visibleRoots}
            selectedId={selected.id}
            expanded={[...chain.map((n) => n.id), ...visibleRoots.map((r) => r.id)]}
            showInactive={showInactive}
            levelNames={Object.fromEntries(levelNames)}
          />
        </section>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 xl:self-start">
          <section className="rounded-lg border border-line bg-surface-raised p-5 shadow-raised">
            <nav aria-label={t("organisation.path")} className="mb-3 flex flex-wrap items-center gap-1 text-xs text-ink-muted">
              {chain.slice(0, -1).map((n) => (
                <span key={n.id} className="flex items-center gap-1">
                  <Link href={{ pathname: "/organisation", query: { knoten: n.id } }} className="hover:text-ink hover:underline">
                    {n.name}
                  </Link>
                  <ChevronRight className="size-3" />
                </span>
              ))}
            </nav>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-ink-muted uppercase">
                  {selected.kind === "location" ? <Store className="size-3.5" /> : <Network className="size-3.5" />}
                  {typeLabel}
                  {selected.shortCode ? ` · ${selected.shortCode}` : null}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-ink" data-testid="node-title">
                  {selected.name}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <StatusBadge tone={selected.active ? "success" : "neutral"}>
                    {selected.active ? t("organisation.active") : t("organisation.inactive")}
                  </StatusBadge>
                  {selected.kind === "location" && canSeeModule("location.view", ctx.assignments, ctx.readOnly) ? (
                    <Link href={`/standorte/${selected.id}`} className="text-sm font-medium text-brand hover:underline" data-testid="location-details-link">
                      {t("organisation.editLocationDetails")}
                    </Link>
                  ) : null}
                </div>
              </div>
              <NodeActions
                node={{ id: selected.id, kind: selected.kind, name: selected.name, active: selected.active, levelTypeId: selected.levelTypeId, shortCode: selected.shortCode }}
                canManage={canManage}
                canAddUnit={writable && selected.kind !== "location" && can(ctx.assignments, "org.manage", selected.path)}
                canAddLocation={canAddLocation}
                levelTypes={(levelTypes ?? []).filter((l) => l.active).map((l) => ({ id: l.id, name: l.name }))}
                targets={targets}
                stats={stats}
                blockers={blockers.map((b) => b.name)}
                parentActive={!selected.parentId || byId.get(selected.parentId)?.active !== false}
              />
            </div>

            {selected.kind !== "location" ? (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-ink">{t("organisation.contents")}</h3>
                {selected.children.length === 0 ? (
                  <p className="mt-2 text-sm text-ink-muted">{t("organisation.noContents")}</p>
                ) : (
                  <ul className="mt-2 divide-y divide-line rounded-md border border-line">
                    {selected.children
                      .filter((c) => showInactive || c.active)
                      .map((c) => (
                        <ChildRow key={c.id} node={c} levelName={c.levelTypeId ? levelNames.get(c.levelTypeId) : undefined} t={t} />
                      ))}
                  </ul>
                )}
              </div>
            ) : null}
          </section>

          {showAssignees ? (
            <Assignees
              node={{ id: selected.id, kind: selected.kind }}
              direct={direct}
              inherited={inherited}
              roles={roles.map((r) => ({ value: r, label: roleName(r) }))}
              people={(profiles ?? []).map((p) => ({ id: p.id, label: `${p.full_name} · ${p.email}` }))}
            />
          ) : null}
        </div>
      </div>
    </>
  );
}

function ChildRow({ node, levelName, t }: { node: OrgNode; levelName?: string; t: Awaited<ReturnType<typeof getTranslations>> }) {
  return (
    <li>
      <Link
        href={{ pathname: "/organisation", query: { knoten: node.id } }}
        className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-surface-sunken"
      >
        {node.kind === "location" ? <Store className="size-4 text-ink-muted" /> : <Network className="size-4 text-ink-muted" />}
        <span className="min-w-0 flex-1 truncate font-medium text-ink">{node.name}</span>
        <span className="text-xs text-ink-muted">
          {node.kind === "location" ? node.shortCode : (levelName ?? t("organisation.unit"))}
        </span>
        {!node.active ? <StatusBadge tone="neutral">{t("organisation.inactive")}</StatusBadge> : null}
      </Link>
    </li>
  );
}
