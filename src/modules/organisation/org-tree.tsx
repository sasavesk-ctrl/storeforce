"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight, Network, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrgNode } from "./tree";

/** Aufklappbarer Organisationsbaum. Der Pfad zum gewählten Knoten ist offen. */
export function OrgTree({
  roots,
  selectedId,
  expanded,
  showInactive,
  levelNames,
}: {
  roots: OrgNode[];
  selectedId: string;
  expanded: string[];
  showInactive: boolean;
  levelNames: Record<string, string>;
}) {
  const [open, setOpen] = useState(() => new Set(expanded));
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <ul role="tree" className="grid gap-0.5">
      {roots.map((n) => (
        <TreeItem key={n.id} node={n} depth={0} open={open} toggle={toggle} selectedId={selectedId} showInactive={showInactive} levelNames={levelNames} />
      ))}
    </ul>
  );
}

function TreeItem({
  node,
  depth,
  open,
  toggle,
  selectedId,
  showInactive,
  levelNames,
}: {
  node: OrgNode;
  depth: number;
  open: Set<string>;
  toggle: (id: string) => void;
  selectedId: string;
  showInactive: boolean;
  levelNames: Record<string, string>;
}) {
  const t = useTranslations("organisation");
  const hasChildren = node.children.length > 0;
  const isOpen = open.has(node.id);
  const selected = node.id === selectedId;
  const Icon = node.kind === "location" ? Store : Network;
  const query = showInactive ? { knoten: node.id, inaktiv: "1" } : { knoten: node.id };

  return (
    <li role="treeitem" aria-expanded={hasChildren ? isOpen : undefined} aria-selected={selected}>
      <div className="flex items-center" style={{ paddingLeft: `${depth * 1}rem` }}>
        {hasChildren ? (
          <button
            type="button"
            onClick={() => toggle(node.id)}
            aria-label={isOpen ? t("collapse", { name: node.name }) : t("expand", { name: node.name })}
            className="flex size-7 shrink-0 items-center justify-center rounded text-ink-muted hover:bg-surface-sunken"
          >
            <ChevronRight className={cn("size-4 transition-transform", isOpen && "rotate-90")} />
          </button>
        ) : (
          <span className="size-7 shrink-0" />
        )}
        <Link
          href={{ pathname: "/organisation", query }}
          aria-current={selected ? "page" : undefined}
          className={cn(
            "flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1 text-sm",
            selected ? "bg-brand-soft font-semibold text-brand-strong" : "text-ink hover:bg-surface-sunken",
            !node.active && "text-ink-muted line-through decoration-ink-muted/50",
          )}
        >
          <Icon className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
          <span className="truncate">{node.name}</span>
          {node.kind === "location" && node.shortCode ? (
            <span className="ml-auto shrink-0 text-xs text-ink-muted">{node.shortCode}</span>
          ) : node.levelTypeId && levelNames[node.levelTypeId] ? (
            <span className="ml-auto shrink-0 text-xs text-ink-muted">{levelNames[node.levelTypeId]}</span>
          ) : null}
        </Link>
      </div>
      {hasChildren && isOpen ? (
        <ul role="group" className="grid gap-0.5">
          {node.children.map((c) => (
            <TreeItem key={c.id} node={c} depth={depth + 1} open={open} toggle={toggle} selectedId={selectedId} showInactive={showInactive} levelNames={levelNames} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
