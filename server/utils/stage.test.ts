// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { Report, StageDay } from "../db/schema";
import {
  buildTimesheet,
  countOccurrences,
  formatHours,
  monthBounds,
  parseTimeToMinutes,
  reportHours,
  totalHoursFromReports,
} from "./stage";

function makeReport(
  reportDate: string,
  overrides: Partial<Report> = {},
): Report {
  return {
    id: `report-${reportDate}`,
    reportDate,
    startTime: null,
    endTime: null,
    keyUpdate: null,
    summary: null,
    tasks: [],
    technologies: [],
    difficulties: null,
    solutions: null,
    tomorrowPlan: null,
    needsHelp: false,
    helpDetails: null,
    comments: null,
    projectId: null,
    customFields: {},
    includeSignature: false,
    signerName: null,
    signerRole: null,
    signatureDate: null,
    includeSupervisorSignature: false,
    supervisorSignerName: null,
    supervisorSignerRole: null,
    supervisorSignatureDate: null,
    status: "brouillon",
    createdAt: new Date("2026-03-01T09:00:00Z"),
    updatedAt: new Date("2026-03-01T09:00:00Z"),
    ...overrides,
  };
}

function makeDay(
  dayDate: string,
  kind: StageDay["kind"],
  note: string | null = null,
): StageDay {
  return {
    id: `day-${dayDate}`,
    dayDate,
    kind,
    note,
    createdAt: new Date("2026-03-01T09:00:00Z"),
    updatedAt: new Date("2026-03-01T09:00:00Z"),
  };
}

describe("utilitaires de temps", () => {
  it("valide et convertit les horaires", () => {
    expect(parseTimeToMinutes("00:00")).toBe(0);
    expect(parseTimeToMinutes("23:59")).toBe(1439);
    expect(parseTimeToMinutes("8:30")).toBeNull();
    expect(parseTimeToMinutes("24:00")).toBeNull();
    expect(parseTimeToMinutes(undefined)).toBeNull();
  });

  it("calcule les heures d'un rapport", () => {
    expect(reportHours({ startTime: "08:30", endTime: "17:00" })).toBe(8.5);
    expect(reportHours({ startTime: "12:00", endTime: "11:00" })).toBe(0);
    expect(reportHours({ startTime: "", endTime: "17:00" })).toBe(0);
    expect(
      totalHoursFromReports([
        { startTime: "08:00", endTime: "12:00" },
        { startTime: "13:00", endTime: "17:30" },
      ]),
    ).toBe(8.5);
  });

  it("formate les heures en heures et minutes", () => {
    expect(formatHours(0)).toBe("0 h");
    expect(formatHours(8.5)).toBe("8 h 30");
    expect(formatHours(7.999)).toBe("8 h");
    expect(formatHours(-1)).toBe("0 h");
  });

  it("détermine les bornes d'un mois", () => {
    expect(monthBounds("2026-04")).toEqual({
      first: "2026-04-01",
      last: "2026-04-30",
    });
    expect(monthBounds("2024-02")).toEqual({
      first: "2024-02-01",
      last: "2024-02-29",
    });
  });
});

describe("relevé mensuel", () => {
  it("construit les lignes ouvrées et applique les types de journée", () => {
    const reports = [
      makeReport("2026-03-02", { startTime: "08:30", endTime: "17:00" }),
      makeReport("2026-03-03", { startTime: "09:00", endTime: "17:00" }),
      // Un rapport un jour d'absence est neutralisé.
      makeReport("2026-03-05", { startTime: "09:00", endTime: "17:00" }),
      // Samedi travaillé : la ligne est ajoutée au relevé.
      makeReport("2026-03-07", { startTime: "09:00", endTime: "12:30" }),
      // Jour ouvré sans horaires : compté travaillé, 0 h.
      makeReport("2026-03-09"),
    ];
    const days = [
      makeDay("2026-03-03", "teletravail", "Télétravail exceptionnel"),
      makeDay("2026-03-04", "teletravail"),
      makeDay("2026-03-05", "absence", "Maladie"),
      makeDay("2026-03-06", "conge"),
      // Dimanche saisi manuellement.
      makeDay("2026-03-08", "teletravail"),
    ];

    const timesheet = buildTimesheet("2026-03", reports, days);
    expect(timesheet.month).toBe("2026-03");
    expect(timesheet.rows).toHaveLength(24);

    const byDate = new Map(timesheet.rows.map((row) => [row.date, row]));

    expect(byDate.get("2026-03-02")).toMatchObject({
      status: "presentiel",
      hours: 8.5,
      isWorked: true,
      isRemote: false,
      isAbsent: false,
    });
    expect(byDate.get("2026-03-03")).toMatchObject({
      status: "teletravail",
      kind: "teletravail",
      hours: 8,
      isWorked: true,
      isRemote: true,
      note: "Télétravail exceptionnel",
    });
    expect(byDate.get("2026-03-04")).toMatchObject({
      status: "a_completer",
      hours: 0,
      isWorked: false,
      isRemote: true,
      reportId: null,
    });
    expect(byDate.get("2026-03-05")).toMatchObject({
      status: "absence",
      hours: 0,
      isWorked: false,
      isAbsent: true,
      reportId: "report-2026-03-05",
      note: "Maladie",
    });
    expect(byDate.get("2026-03-06")).toMatchObject({
      status: "conge",
      isAbsent: true,
    });
    expect(byDate.get("2026-03-07")).toMatchObject({
      status: "presentiel",
      hours: 3.5,
      isWorked: true,
    });
    expect(byDate.get("2026-03-08")).toMatchObject({
      status: "a_completer",
      isRemote: true,
    });
    expect(byDate.get("2026-03-09")).toMatchObject({
      status: "presentiel",
      hours: 0,
      isWorked: true,
    });
    expect(byDate.get("2026-03-10")).toMatchObject({
      status: "non_renseigne",
      label: "—",
      isWorked: false,
    });

    // Les rapports d'un autre mois sont ignorés.
    const otherMonth = buildTimesheet(
      "2026-04",
      [makeReport("2026-03-02", { startTime: "08:00", endTime: "16:00" })],
      [makeDay("2026-03-03", "absence")],
    );
    expect(otherMonth.totals.hours).toBe(0);

    expect(timesheet.totals).toEqual({
      workedDays: 4,
      remoteDays: 3,
      absentDays: 2,
      hours: 20,
      reportCount: 5,
    });
  });

  it("compte les occurrences en ignorant les valeurs vides", () => {
    expect(
      countOccurrences([
        "TypeScript",
        " React ",
        "TypeScript",
        "",
        "  ",
        "SQL",
      ]),
    ).toEqual([
      { value: "TypeScript", count: 2 },
      { value: "React", count: 1 },
      { value: "SQL", count: 1 },
    ]);
    expect(countOccurrences([])).toEqual([]);
  });
});
