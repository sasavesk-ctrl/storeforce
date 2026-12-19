import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Tailwind-Klassen zusammenführen (spätere Klassen überschreiben frühere). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
