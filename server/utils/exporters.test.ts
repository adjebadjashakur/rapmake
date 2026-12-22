// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { Profile, Report } from "../db/schema";
import { buildReportsCsv, buildReportsMarkdown } from "./exporters";

const profile = {
  id: "11111111-1111-4111-8111-111111111111",
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.test",
  phone: null,
  company: "Analytical Engines",
  service: "Recherche",
  position: "Stagiaire",
  supervisor: "Charles Babbage",
  startDate: "2026-03-02",
  endDate: "2026-06-30",
  subject: "Moteur analytique",
  project: "rapMake",
  school: "Université de Paris",
  diploma: "Master informatique",
  pedagogicalTutor: "Marie Curie",
  weeklyHours: 35,
  targetHours: 490,
  remotePolicy: "Télétravail possible 1 jour par semaine",
  companyLogo: null,
  schoolLogo: null,
  pdfSettings: null,
  createdAt: new Date("2026-03-02T09:00:00Z"),
  updatedAt: new Date("2026-03-02T09:00:00Z"),
} satisfies Profile;

function makeReport(overrides: Partial<Report>): Report {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    reportDate: "2026-03-02",
    startTime: "08:30",
    endTime: "17:00",
    keyUpdate: "Mise en place du générateur PDF",
    summary: "Journée de développement.",
    tasks: ["Développement", "Tests"],
    technologies: ["TypeScript"],
    difficulties: "Aucune",
    solutions: "Aucune",
    tomorrowPlan: "Revue de code",
    needsHelp: false,
    helpDetails: null,
    comments: null,
    status: "termine",
    createdAt: new Date("2026-03-02T17:00:00Z"),
    updatedAt: new Date("2026-03-02T17:00:00Z"),
    ...overrides,
  };
}

describe("exports des rapports", () => {
  it("génère un journal Markdown complet trié par date", () => {
    const markdown = buildReportsMarkdown(
      [
        makeReport({
          id: "report-2",
          reportDate: "2026-03-03",
          keyUpdate: "Revue de code",
          startTime: null,
          endTime: null,
          needsHelp: true,
          helpDetails: "Blocage sur la CI",
          status: "brouillon",
        }),
        makeReport({}),
      ],
      profile,
    );

    expect(markdown).toContain("# Journal de stage — Ada Lovelace");
    expect(markdown).toContain("**Établissement :** Université de Paris");
    expect(markdown).toContain("**Maître de stage :** Charles Babbage");
    expect(markdown).toContain("**Tuteur pédagogique :** Marie Curie");
    expect(markdown).toContain("**Objectif d'heures :** 490 h");
    expect(markdown).toContain("**2 rapports**");
    expect(markdown.indexOf("## lundi 2 mars 2026")).toBeLessThan(
      markdown.indexOf("## mardi 3 mars 2026"),
    );
    expect(markdown).toContain("08:30 – 17:00 (8 h 30)");
    expect(markdown).toContain(
      "### Tâches réalisées\n\n- Développement\n- Tests",
    );
    expect(markdown).toContain("### Besoin d'aide\n\nBlocage sur la CI");
    expect(markdown).toContain("**Statut :** Brouillon");
    expect(markdown.endsWith("\n")).toBe(true);
  });

  it("gère un profil absent", () => {
    const markdown = buildReportsMarkdown([], null);
    expect(markdown).toContain("# Journal de stage\n");
    expect(markdown).toContain("**0 rapport**");
  });

  it("génère un CSV UTF-8 avec séparateur point-virgule et échappement", () => {
    const csv = buildReportsCsv([
      makeReport({
        summary: 'Ligne avec "guillemets"; et point-virgule',
        tasks: ["Tâche A", "Tâche B"],
        startTime: "09:00",
        endTime: "12:30",
        needsHelp: true,
        helpDetails: "Besoin d'un avis",
      }),
      makeReport({
        id: "report-2",
        reportDate: "2026-03-03",
        startTime: null,
        endTime: null,
        status: "archive",
      }),
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toContain("Date;Début;Fin;Heures;Statut");
    expect(lines[0]).toContain("Mise à jour clé;Résumé;Tâches");
    expect(lines[1]).toContain("2026-03-02;09:00;12:30;3 h 30;Terminé");
    expect(lines[1]).toContain('"Ligne avec ""guillemets""; et point-virgule"');
    expect(lines[1]).toContain("Tâche A, Tâche B");
    expect(lines[1]).toContain(";Oui;Besoin d'un avis;");
    expect(lines[2]).toContain("2026-03-03;;;;Archivé");
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});
