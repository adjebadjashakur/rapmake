import { describe, expect, it } from "vitest";

import type { StageDocument, StageMilestone } from "./api";
import {
  countOverdue,
  currentMonth,
  documentsSummary,
  formatHours,
  hoursProgress,
  milestonesSummary,
  monthBounds,
  parseTimeToMinutes,
  reportHours,
  totalHoursFromReports,
} from "./stage";

function makeDocument(overrides: Partial<StageDocument>): StageDocument {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Document",
    category: "autre",
    status: "a_faire",
    dueDate: null,
    notes: null,
    fileName: null,
    fileType: null,
    fileSize: null,
    filePath: null,
    createdAt: "2026-03-01T09:00:00.000Z",
    updatedAt: "2026-03-01T09:00:00.000Z",
    ...overrides,
  };
}

function makeMilestone(overrides: Partial<StageMilestone>): StageMilestone {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    title: "Jalon",
    description: null,
    dueDate: null,
    status: "a_faire",
    progress: 0,
    createdAt: "2026-03-01T09:00:00.000Z",
    updatedAt: "2026-03-01T09:00:00.000Z",
    ...overrides,
  };
}

describe("calculs d'heures", () => {
  it("convertit les horaires en minutes et calcule une durée de journée", () => {
    expect(parseTimeToMinutes("08:30")).toBe(510);
    expect(parseTimeToMinutes(" 17:00 ")).toBe(1020);
    expect(parseTimeToMinutes("25:00")).toBeNull();
    expect(parseTimeToMinutes("")).toBeNull();
    expect(parseTimeToMinutes(null)).toBeNull();

    expect(reportHours({ startTime: "08:30", endTime: "17:00" })).toBe(8.5);
    expect(reportHours({ startTime: "17:00", endTime: "08:30" })).toBe(0);
    expect(reportHours({ startTime: "09:00", endTime: "09:00" })).toBe(0);
    expect(reportHours({ startTime: null, endTime: "17:00" })).toBe(0);
  });

  it("totalise et formate les heures", () => {
    expect(
      totalHoursFromReports([
        { startTime: "08:30", endTime: "17:00" },
        { startTime: "09:00", endTime: "12:15" },
        { startTime: null, endTime: null },
      ]),
    ).toBe(11.75);

    expect(formatHours(0)).toBe("0 h");
    expect(formatHours(7)).toBe("7 h");
    expect(formatHours(7.5)).toBe("7 h 30");
    expect(formatHours(7.25)).toBe("7 h 15");
    expect(formatHours(-3)).toBe("0 h");
  });

  it("calcule les bornes d'un mois et la progression vers l'objectif", () => {
    expect(monthBounds("2026-02")).toEqual({
      first: "2026-02-01",
      last: "2026-02-28",
    });
    expect(monthBounds("2024-02").last).toBe("2024-02-29");
    expect(monthBounds("2026-12").last).toBe("2026-12-31");
    expect(currentMonth(new Date(2026, 2, 15))).toBe("2026-03");

    expect(hoursProgress(245, 490)).toEqual({ percent: 50, remaining: 245 });
    expect(hoursProgress(600, 490)).toEqual({ percent: 100, remaining: 0 });
    expect(hoursProgress(10, null)).toEqual({ percent: 0, remaining: null });
    expect(hoursProgress(10, 0)).toEqual({ percent: 0, remaining: null });
  });
});

describe("synthèse du dossier", () => {
  it("résume les documents par statut", () => {
    const documents = [
      makeDocument({ status: "valide" }),
      makeDocument({ status: "valide" }),
      makeDocument({ status: "en_cours" }),
      makeDocument({ status: "a_faire" }),
    ];
    expect(documentsSummary(documents)).toEqual({
      total: 4,
      valide: 2,
      enCours: 1,
      aFaire: 1,
      percent: 50,
    });
    expect(documentsSummary([])).toEqual({
      total: 0,
      valide: 0,
      enCours: 0,
      aFaire: 0,
      percent: 0,
    });
  });

  it("résume les jalons et leur progression moyenne", () => {
    const milestones = [
      makeMilestone({ status: "termine", progress: 100 }),
      makeMilestone({ status: "en_cours", progress: 50 }),
      makeMilestone({ status: "a_faire", progress: 0 }),
    ];
    expect(milestonesSummary(milestones)).toEqual({
      total: 3,
      termines: 1,
      averageProgress: 50,
    });
    expect(milestonesSummary([])).toEqual({
      total: 0,
      termines: 0,
      averageProgress: 0,
    });
  });

  it("compte les échéances dépassées non soldées", () => {
    const documents = [
      makeDocument({ status: "a_faire", dueDate: "2026-03-01" }),
      makeDocument({ status: "valide", dueDate: "2026-02-01" }),
      makeDocument({ status: "en_cours", dueDate: "2026-03-10" }),
      makeDocument({ status: "a_faire", dueDate: null }),
    ];
    const milestones = [
      makeMilestone({ status: "en_cours", dueDate: "2026-03-02" }),
      makeMilestone({ status: "termine", dueDate: "2026-02-02" }),
      makeMilestone({ status: "a_faire", dueDate: "2026-04-01" }),
    ];
    expect(countOverdue(documents, milestones, "2026-03-05")).toBe(2);
    expect(countOverdue([], [], "2026-03-05")).toBe(0);
  });
});
