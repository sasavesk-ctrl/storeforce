"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { NativeSelect } from "@/components/native-select";
import { Label } from "@/components/ui/label";

/** Filiale wählen; Woche und Tag bleiben erhalten (teilbare Adresse). */
export function LocationPicker({
  locations,
  value,
  week,
  day,
}: {
  locations: { id: string; label: string }[];
  value: string;
  week: string;
  day: string | null;
}) {
  const t = useTranslations("planning");
  const router = useRouter();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="plan-location">{t("location")}</Label>
      <NativeSelect
        id="plan-location"
        value={value}
        className="w-72 max-w-full"
        onChange={(e) => {
          const q = new URLSearchParams({ filiale: e.target.value, woche: week });
          if (day) q.set("tag", day);
          router.push(`/planung?${q.toString()}`);
        }}
      >
        {locations.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
