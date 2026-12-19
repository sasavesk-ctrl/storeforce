"use client";

import { useTranslations } from "next-intl";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Zeigt eine Fehler- oder Erfolgsmeldung aus einem Formular (Übersetzungsschlüssel). */
export function FormMessage({
  error,
  success,
  values,
}: {
  error?: string;
  success?: string;
  values?: Record<string, string | number>;
}) {
  const t = useTranslations();
  if (!error && !success) return null;
  return error ? (
    <Alert variant="destructive" role="alert">
      <CircleAlert />
      <AlertDescription>{t(error, values)}</AlertDescription>
    </Alert>
  ) : (
    <Alert variant="success" role="status">
      <CircleCheck />
      <AlertDescription>{t(success!, values)}</AlertDescription>
    </Alert>
  );
}
