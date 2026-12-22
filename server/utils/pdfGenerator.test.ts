// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { Attachment, Profile, Report } from "../db/schema";
import {
  generateDailyPdf,
  generateSynthesisPdf,
  generateTimesheetPdf,
  generateWeeklyPdf,
  type SynthesisData,
} from "./pdfGenerator";
import { buildTimesheet } from "./stage";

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
  createdAt: new Date("2026-03-02T09:00:00Z"),
  updatedAt: new Date("2026-03-02T09:00:00Z"),
} satisfies Profile;

const report = {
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
} satisfies Report;

const attachments: Attachment[] = [];

function pdfText(buffer: Buffer): string {
  return buffer.toString("latin1");
}

function pageNumbers(text: string): number[] {
  return Array.from(text.matchAll(/Page (\d+) \/ (\d+)/g), (match) =>
    Number(match[2]),
  );
}

describe("génération PDF", () => {
  it("produit un rapport journalier valide avec l'auteur du profil", async () => {
    const buffer = await generateDailyPdf(report, profile, attachments);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).not.toContain("ADJEBADJA ABDOUL-CHAKOUR");
    expect(text).toMatch(/Ada Lovelace|Ada/);
    expect(text).toContain("Rapport journalier");
    expect(text).toContain("Sommaire");
    expect(text).toContain("Document confidentiel");
    expect(text).toContain("Page 1 /");
    expect(text).toContain("LE STAGIAIRE");
    expect(text).toContain("Babbage");
    const totals = pageNumbers(text);
    expect(totals.length).toBeGreaterThanOrEqual(3);
    expect(new Set(totals).size).toBe(1);
  });

  it("gère un profil absent sans auteur codé en dur", async () => {
    const buffer = await generateDailyPdf(report, null, attachments);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).not.toContain("ADJEBADJA ABDOUL-CHAKOUR");
    expect(text).toContain("Document confidentiel");
  });

  it("produit un rapport hebdomadaire valide", async () => {
    const buffer = await generateWeeklyPdf(
      [report],
      profile,
      "2026-03-02",
      "2026-03-06",
      1,
      attachments,
    );
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).toContain("Rapport hebdomadaire");
    expect(text).toContain("Document confidentiel");
    expect(text).toContain("LE STAGIAIRE");
  });

  it("produit un relevé mensuel d'heures avec visas", async () => {
    const timesheet = buildTimesheet(
      "2026-03",
      [
        report,
        {
          ...report,
          id: "33333333-3333-4333-8333-333333333333",
          reportDate: "2026-03-03",
        },
      ],
      [
        {
          id: "44444444-4444-4444-8444-444444444444",
          dayDate: "2026-03-04",
          kind: "absence",
          note: "Rendez-vous médical",
          createdAt: new Date("2026-03-04T09:00:00Z"),
          updatedAt: new Date("2026-03-04T09:00:00Z"),
        },
      ],
    );
    const buffer = await generateTimesheetPdf(timesheet, profile);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).toContain("Relev");
    expect(text).toContain("Document confidentiel");
    expect(text).toContain("LE STAGIAIRE");
    expect(text).toContain("Marie Curie");
    expect(text).toContain("Page 1 /");
  });

  it("produit un bilan de stage complet ou vide", async () => {
    const data: SynthesisData = {
      from: null,
      to: null,
      reportCount: 1,
      weeksCount: 1,
      totalHours: 8.5,
      tasks: [{ value: "Développement", count: 1 }],
      technologies: [{ value: "TypeScript", count: 1 }],
      difficulties: [{ date: "2026-03-02", text: "Configuration PDF" }],
      solutions: [{ date: "2026-03-02", text: "Lecture de la documentation" }],
      timeline: [
        {
          date: "2026-03-02",
          keyUpdate: "Mise en place du générateur PDF",
          summary: "Journée de développement.",
        },
      ],
      documents: {
        total: 1,
        valide: 1,
        enCours: 0,
        aFaire: 0,
        items: [
          {
            name: "Convention de stage",
            category: "convention",
            status: "valide",
            dueDate: "2026-03-10",
          },
        ],
      },
      milestones: {
        total: 1,
        termines: 1,
        items: [
          {
            title: "Premier livrable",
            status: "termine",
            progress: 100,
            dueDate: "2026-04-01",
          },
        ],
      },
    };
    const buffer = await generateSynthesisPdf(data, profile);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).toContain("Bilan de stage");
    expect(text).toContain("Document confidentiel");
    expect(text).toContain("LE STAGIAIRE");
    expect(text).toContain("Charles Babbage");
    expect(text).toContain("Page 1 /");

    const empty = await generateSynthesisPdf(
      {
        ...data,
        from: "2026-04-01",
        to: "2026-04-30",
        reportCount: 0,
        weeksCount: 0,
        totalHours: 0,
        tasks: [],
        technologies: [],
        difficulties: [],
        solutions: [],
        timeline: [],
        documents: {
          total: 0,
          valide: 0,
          enCours: 0,
          aFaire: 0,
          items: [],
        },
        milestones: { total: 0, termines: 0, items: [] },
      },
      null,
    );
    expect(empty.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdfText(empty)).toContain("Document confidentiel");
  });
});
