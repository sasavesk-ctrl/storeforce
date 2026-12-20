"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { saveLocationDetails } from "./actions";
import { CANTONS } from "./cantons";

export type LocationDetails = {
  id: string;
  name: string;
  shortCode: string;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  canton: string;
  leadMinutes: number;
  trailMinutes: number;
};

/** Stammdaten eines Standorts (E28); ohne Recht nur lesend */
export function DetailsForm({ location, readOnly }: { location: LocationDetails; readOnly: boolean }) {
  const t = useTranslations("locations");
  const tc = useTranslations("cantons");
  const [state, action] = useActionState(saveLocationDetails, undefined);
  const v = state?.values;
  return (
    <form action={action} className="grid gap-4" data-testid="location-details">
      <input type="hidden" name="location" value={location.id} />
      <FormMessage error={state?.error} success={state?.success} />
      <fieldset disabled={readOnly} className="grid gap-4 disabled:opacity-100">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <Field label={t("fields.name")} htmlFor="loc-name" required>
            <Input id="loc-name" name="name" required maxLength={120} defaultValue={v?.name ?? location.name} className="h-10" />
          </Field>
          <Field label={t("fields.shortCode")} htmlFor="loc-code" required>
            <Input
              id="loc-code"
              name="code"
              required
              maxLength={16}
              pattern="[A-Za-z0-9][A-Za-z0-9\-]{0,15}"
              defaultValue={v?.code ?? location.shortCode}
              className="h-10 uppercase"
            />
          </Field>
        </div>
        <Field label={t("fields.street")} htmlFor="loc-street">
          <Input id="loc-street" name="street" maxLength={120} defaultValue={v?.street ?? location.street ?? ""} className="h-10" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)]">
          <Field label={t("fields.postalCode")} htmlFor="loc-plz">
            <Input
              id="loc-plz"
              name="postalCode"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              defaultValue={v?.postalCode ?? location.postalCode ?? ""}
              className="h-10"
            />
          </Field>
          <Field label={t("fields.city")} htmlFor="loc-city">
            <Input id="loc-city" name="city" maxLength={80} defaultValue={v?.city ?? location.city ?? ""} className="h-10" />
          </Field>
          <Field label={t("fields.canton")} htmlFor="loc-canton" required hint={t("fields.cantonHint")}>
            <NativeSelect id="loc-canton" name="canton" required defaultValue={v?.canton ?? location.canton}>
              {CANTONS.map((c) => (
                <option key={c} value={c}>
                  {tc(c)}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("fields.leadMinutes")} htmlFor="loc-lead" required hint={t("fields.leadHint")}>
            <Input
              id="loc-lead"
              name="leadMinutes"
              type="number"
              min={0}
              max={240}
              step={5}
              required
              defaultValue={v?.leadMinutes ?? location.leadMinutes}
              className="h-10"
            />
          </Field>
          <Field label={t("fields.trailMinutes")} htmlFor="loc-trail" required hint={t("fields.trailHint")}>
            <Input
              id="loc-trail"
              name="trailMinutes"
              type="number"
              min={0}
              max={240}
              step={5}
              required
              defaultValue={v?.trailMinutes ?? location.trailMinutes}
              className="h-10"
            />
          </Field>
        </div>
      </fieldset>
      {!readOnly ? (
        <div>
          <SubmitButton>{t("saveDetails")}</SubmitButton>
        </div>
      ) : null}
    </form>
  );
}
