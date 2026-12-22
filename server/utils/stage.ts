import type { Report, StageDay } from "../db/schema";

export type StageDayKind =
  "presentiel" | "teletravail" | "absence" | "conge" | "ferie";

export type TimesheetStatus =
  | "presentiel"
  | "teletravail"
  | "absence"
  | "conge"
  | "ferie"
  | "non_renseigne"
  | "a_completer";

export type TimesheetRow = {
  date: string;
  weekday: string;
  reportId: string | null;
  startTime: string | null;
  endTime: string | null;
  hours: number;
  kind: StageDayKind | null;
  status: TimesheetStatus;
  label: string;
  note: string | null;
  isWorked: boolean;
  isRemote: boolean;
  isAbsent: boolean;
};

export type Timesheet = {
  month: string;
  label: string;
  rows: TimesheetRow[];
  totals: {
    workedDays: number;
    remoteDays: number;
    absentDays: number;
    hours: number;
    reportCount: number;
  };
};

const ABSENCE_KINDS = new Set<StageDayKind>(["absence", "conge", "ferie"]);

const STATUS_LABELS: Record<TimesheetStatus, string> = {
  presentiel: "Présentiel",
  teletravail: "Télétravail",
  absence: "Absence",
  conge: "Congé",
  ferie: "Jour férié",
  non_renseigne: "—",
  a_completer: "À compléter",
};

export function parseTimeToMinutes(time?: string | null): number | null {
  if (!time) return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

/** Durée d'une journée de rapport en heures décimales (0 si horaires absents/invalides). */
export function reportHours(report: {
  startTime?: string | null;
  endTime?: string | null;
}): number {
  const start = parseTimeToMinutes(report.startTime);
  const end = parseTimeToMinutes(report.endTime);
  if (start === null || end === null || end <= start) return 0;
  return Math.round(((end - start) / 60) * 100) / 100;
}

export function totalHoursFromReports(
  reports: { startTime?: string | null; endTime?: string | null }[],
): number {
  const total = reports.reduce((sum, report) => sum + reportHours(report), 0);
  return Math.round(total * 100) / 100;
}

export function formatHours(hours: number): string {
  const totalMinutes = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00`);
  return date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}

export function monthBounds(month: string): { first: string; last: string } {
  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return {
    first: `${month}-01`,
    last: `${month}-${String(daysInMonth).padStart(2, "0")}`,
  };
}

function weekdayName(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString("fr-FR", {
    weekday: "long",
  });
}

function isWeekendDate(dateStr: string): boolean {
  const [year = 0, month = 1, day = 1] = dateStr.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 || weekday === 6;
}

function enumerateMonthDates(month: string): string[] {
  const { last } = monthBounds(month);
  const dates: string[] = [];
  const [year = 0, monthNumber = 1] = month.split("-").map(Number);
  const lastDay = Number(last.slice(-2));
  for (let day = 1; day <= lastDay; day++) {
    dates.push(
      `${year}-${String(monthNumber).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    );
  }
  return dates.filter((date) => !isWeekendDate(date));
}

/**
 * Construit le relevé mensuel de présence : jours ouvrés du mois + jours
 * éventuellement renseignés le week-end, en croisant rapports et types de
 * journée (télétravail, absence, congé, férié).
 */
export function buildTimesheet(
  month: string,
  reports: Report[],
  dayEntries: StageDay[],
): Timesheet {
  const { first, last } = monthBounds(month);
  const monthReports = reports.filter(
    (report) => report.reportDate >= first && report.reportDate <= last,
  );
  const monthEntries = dayEntries.filter(
    (day) => day.dayDate >= first && day.dayDate <= last,
  );
  const reportByDate = new Map(
    monthReports.map((report) => [report.reportDate, report]),
  );
  const entryByDate = new Map(
    monthEntries.map((entry) => [entry.dayDate, entry]),
  );

  const dateSet = new Set<string>(enumerateMonthDates(month));
  for (const report of monthReports) dateSet.add(report.reportDate);
  for (const entry of monthEntries) dateSet.add(entry.dayDate);
  const dates = Array.from(dateSet).sort();

  const rows: TimesheetRow[] = dates.map((date) => {
    const report = reportByDate.get(date);
    const entry = entryByDate.get(date);
    const kind = (entry?.kind as StageDayKind | undefined) ?? null;
    const note = entry?.note ?? null;
    const base = {
      date,
      weekday: weekdayName(date),
      reportId: report?.id ?? null,
      startTime: report?.startTime ?? null,
      endTime: report?.endTime ?? null,
      note,
    };

    if (kind && ABSENCE_KINDS.has(kind)) {
      return {
        ...base,
        hours: 0,
        kind,
        status: kind,
        label: STATUS_LABELS[kind],
        isWorked: false,
        isRemote: false,
        isAbsent: true,
      };
    }

    if (report) {
      const remote = kind === "teletravail";
      return {
        ...base,
        hours: reportHours(report),
        kind,
        status: remote ? "teletravail" : "presentiel",
        label: remote ? STATUS_LABELS.teletravail : STATUS_LABELS.presentiel,
        isWorked: true,
        isRemote: remote,
        isAbsent: false,
      };
    }

    if (kind === "teletravail" || kind === "presentiel") {
      return {
        ...base,
        hours: 0,
        kind,
        status: "a_completer",
        label:
          kind === "teletravail"
            ? "Télétravail (rapport manquant)"
            : "Présentiel (rapport manquant)",
        isWorked: false,
        isRemote: kind === "teletravail",
        isAbsent: false,
      };
    }

    return {
      ...base,
      hours: 0,
      kind,
      status: "non_renseigne",
      label: STATUS_LABELS.non_renseigne,
      isWorked: false,
      isRemote: false,
      isAbsent: false,
    };
  });

  const hours =
    Math.round(rows.reduce((sum, row) => sum + row.hours, 0) * 100) / 100;
  return {
    month,
    label: monthLabel(month),
    rows,
    totals: {
      workedDays: rows.filter((row) => row.isWorked).length,
      remoteDays: rows.filter((row) => row.isRemote).length,
      absentDays: rows.filter((row) => row.isAbsent).length,
      hours,
      reportCount: rows.filter((row) => row.reportId !== null).length,
    },
  };
}

export function countOccurrences(
  values: string[],
): { value: string; count: number }[] {
  const map = new Map<string, number>();
  for (const raw of values) {
    const value = raw.trim();
    if (!value) continue;
    map.set(value, (map.get(value) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, "fr"));
}
