import { addDays, format, startOfWeek } from "date-fns";
import { fr } from "date-fns/locale";

/** Convertit une date (ISO `yyyy-MM-dd` ou ISO complet) en `Date` locale. */
export function parseDate(value: Date | string): Date {
  if (value instanceof Date) return value;
  return new Date(value.includes("T") ? value : `${value}T00:00:00`);
}

/** Clé de date envoyée à l'API (`reportDate`) : `yyyy-MM-dd`. */
export function iso(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/** Du lundi au vendredi de la semaine contenant `ref`. */
export function weekDays(ref: Date): [Date, Date, Date, Date, Date] {
  const monday = startOfWeek(ref, { weekStartsOn: 1 });
  return [0, 1, 2, 3, 4].map((offset) => addDays(monday, offset)) as [
    Date,
    Date,
    Date,
    Date,
    Date,
  ];
}

/** « lundi 18 octobre 2026 » */
export function fmtLong(dateStr: string): string {
  return format(parseDate(dateStr), "EEEE d MMMM yyyy", { locale: fr });
}

/** « 18/10/2026 » */
export function fmtShort(value: Date | string): string {
  return format(parseDate(value), "dd/MM/yyyy");
}
