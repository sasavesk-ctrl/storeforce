import type { StatusTone } from "@/components/status-badge";
import type { AccountStatus } from "./people";

/** Farbe des Kontostatus (Designsystem: Farbe nie allein, immer mit Text) */
export const ACCOUNT_TONE: Record<AccountStatus, StatusTone> = {
  none: "neutral",
  unknown: "neutral",
  invited: "info",
  temp: "warning",
  expired: "danger",
  active: "success",
  locked: "danger",
};
