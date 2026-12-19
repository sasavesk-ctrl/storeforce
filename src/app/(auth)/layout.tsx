import { Brand } from "@/components/layout/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-surface px-4 py-10">
      <div className="mb-8">
        <Brand />
      </div>
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface-raised p-6 shadow-raised sm:p-8">{children}</div>
    </div>
  );
}
