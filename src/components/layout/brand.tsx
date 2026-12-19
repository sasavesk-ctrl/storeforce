import { cn } from "@/lib/utils";

/** storeforce-Marke: Petrol-Fläche mit zwei Schicht-Kacheln (wie im Cover des Designsystems). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-brand", className)}>
      <svg viewBox="0 0 16 16" className="size-4">
        <rect x="2" y="4" width="9" height="2.5" rx="1.25" fill="var(--surface-raised)" />
        <rect x="5" y="9.5" width="9" height="2.5" rx="1.25" fill="var(--brand-soft)" />
      </svg>
    </span>
  );
}

export function Brand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark />
      {collapsed ? null : <span className="text-[15px] font-semibold tracking-tight text-ink">storeforce</span>}
    </span>
  );
}
