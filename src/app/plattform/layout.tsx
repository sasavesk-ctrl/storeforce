import { AppShell } from "@/components/layout/app-shell";

/** Plattformbereich: eigener Einstieg und eigene Navigation, nur für Platform Admins (Block 5). */
export default function PlatformLayout({ children }: LayoutProps<"/plattform">) {
  return <AppShell area="platform">{children}</AppShell>;
}
