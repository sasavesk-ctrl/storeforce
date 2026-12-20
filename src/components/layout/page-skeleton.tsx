export function PageSkeleton() {
  return (
    <div aria-busy="true">
      <div className="h-7 w-48 animate-pulse rounded-md bg-surface-sunken" />
      <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded bg-surface-sunken" />
      <div className="mt-6 h-64 animate-pulse rounded-lg bg-surface-sunken" />
    </div>
  );
}
