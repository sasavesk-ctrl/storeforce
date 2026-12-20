"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, ChevronDown, Network, Store } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setScope } from "./actions";
import type { ScopeOption } from "./scope";

function OptionIcon({ kind }: { kind: ScopeOption["kind"] }) {
  const Icon = kind === "location" ? Store : Network;
  return <Icon className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />;
}

/** Bereichswähler oben (Block 5). Mit nur einem Bereich zeigt er nur dessen Namen. */
export function ScopePicker({ options, selected, labels }: { options: ScopeOption[]; selected: string; labels: Record<string, string> }) {
  const t = useTranslations("scope");
  const [pending, startTransition] = useTransition();
  const current = options.find((o) => o.nodeId === selected);
  const label = (o: ScopeOption | undefined) => (o ? labels[o.nodeId] : "");

  if (options.length <= 1) {
    return (
      <span data-testid="scope" className="flex min-w-0 items-center gap-2 truncate text-sm font-medium text-ink">
        {current ? <OptionIcon kind={current.kind} /> : null}
        <span className="truncate">{label(current)}</span>
      </span>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-testid="scope"
        aria-label={t("choose")}
        disabled={pending}
        className="flex h-9 min-w-0 items-center gap-2 rounded-md border border-line px-3 text-sm font-medium text-ink outline-none hover:bg-surface-sunken focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {current ? <OptionIcon kind={current.kind} /> : null}
        <span className="truncate">{label(current)}</span>
        <ChevronDown className="size-4 shrink-0 text-ink-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("title")}</DropdownMenuLabel>
          {options.map((o) => (
            <DropdownMenuItem
              key={o.nodeId}
              onClick={() =>
                startTransition(async () => {
                  if (o.nodeId === selected) return;
                  const r = await setScope(o.nodeId);
                  if (r.error) toast.error(t("failed"));
                })
              }
            >
              <OptionIcon kind={o.kind} />
              <span className="flex-1 truncate">{labels[o.nodeId]}</span>
              {o.nodeId === selected ? <Check className="size-4 text-brand" /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
