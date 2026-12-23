// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { Attachment, Profile, Project, Report } from "../db/schema";
import type { ReportConfig } from "./reportConfig";
import {
  generateDailyPdf,
  generateSynthesisPdf,
  generateTimesheetPdf,
  generateWeeklyPdf,
  type SynthesisData,
} from "./pdfGenerator";
import { buildTimesheet } from "./stage";
import { DEFAULT_PDF_SETTINGS, type PdfSettings } from "./pdfTheme";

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
  signatureName: null,
  signatureRole: null,
  reportConfig: null,
  signatureImage: null,
  supervisorSignatureName: null,
  supervisorSignatureRole: null,
  supervisorSignatureImage: null,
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
  status: "termine",
  createdAt: new Date("2026-03-02T17:00:00Z"),
  updatedAt: new Date("2026-03-02T17:00:00Z"),
} satisfies Report;

const attachments: Attachment[] = [];

function profileWith(overrides: Partial<PdfSettings>): Profile {
  return {
    ...profile,
    pdfSettings: { ...DEFAULT_PDF_SETTINGS, ...overrides },
  };
}

const synthesisData: SynthesisData = {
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
    expect(text).toContain("ada@example.test");
    expect(text).toContain("Document généré avec rapMake.");
    expect(text).not.toMatch(/Document généré le/);
    expect(text).not.toContain("Signature électronique");
    const totals = pageNumbers(text);
    expect(totals.length).toBeGreaterThanOrEqual(3);
    expect(new Set(totals).size).toBe(1);
    const mentionCount = text.split("Document généré avec rapMake.").length - 1;
    expect(mentionCount).toBe(totals.length);
  });

  it("rend les chapitres dynamiques, le projet et la signature dans les visas", async () => {
    const project = {
      id: "55555555-5555-4555-8555-555555555555",
      name: "Projet Alpha",
      code: "ALPHA",
      description: "Refonte du portail",
      color: "#2563eb",
      archived: false,
      createdAt: new Date("2026-03-01T09:00:00Z"),
      updatedAt: new Date("2026-03-01T09:00:00Z"),
    } satisfies Project;
    const config: ReportConfig = {
      chapters: [
        {
          id: "keyUpdate",
          label: "Mise à jour clé",
          type: "text",
          enabled: false,
        },
        {
          id: "summary",
          label: "Résumé personnalisé",
          type: "textarea",
          enabled: true,
        },
        {
          id: "custom_indicateur",
          label: "Indicateur clé",
          type: "text",
          enabled: true,
        },
        {
          id: "custom_stack",
          label: "Stack complémentaire",
          type: "list",
          enabled: true,
        },
      ],
    };
    const enrichedReport = {
      ...report,
      projectId: project.id,
      keyUpdate: "Texte masqué par la configuration",
      summary: "Résumé affiché",
      needsHelp: false,
      helpDetails: "Détail qui doit rester masqué",
      customFields: {
        custom_indicateur: "8 h productives",
        custom_stack: ["React", "PostgreSQL"],
      },
      includeSignature: true,
      signerName: "Ada Lovelace",
      signerRole: "Ingénieure",
      signatureDate: "2026-03-05",
      includeSupervisorSignature: false,
      supervisorSignerName: null,
      supervisorSignerRole: null,
      supervisorSignatureDate: null,
    } satisfies Report;

    const buffer = await generateDailyPdf(
      enrichedReport,
      { ...profile, reportConfig: config },
      attachments,
      { project, config },
    );
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).toContain("PROJET SUIVI");
    expect(text).toContain("PROJET ASSOCIÉ");
    expect(text).toContain("Projet Alpha");
    expect(text).toContain("DESCRIPTION DU PROJET");
    expect(text).toContain("Refonte du portail");
    expect(text).toContain("RÉSUMÉ PERSONNALISÉ");
    expect(text).toContain("Résumé affiché");
    expect(text).not.toContain("RÉSUMÉ DU TRAVAIL");
    expect(text).not.toContain("Texte masqué par la configuration");
    expect(text).toContain("INDICATEUR CLÉ");
    expect(text).toContain("8 h productives");
    expect(text).toContain("STACK COMPLÉMENTAIRE");
    expect(text).toContain("React");
    expect(text).toContain("PostgreSQL");
    expect(text).not.toContain("Détail qui doit rester masqué");
    expect(text).toContain("Visas");
    expect(text).not.toContain("SIGNATURE ÉLECTRONIQUE");
    expect(text).not.toContain("Signature électronique - rapMake");
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("Ingénieure");
    expect(text).toContain("jeudi 5 mars 2026");
  });

  it("affiche les détails du besoin d'aide lorsqu'il est activé", async () => {
    const buffer = await generateDailyPdf(
      {
        ...report,
        needsHelp: true,
        helpDetails: "Blocage sur la CI",
      },
      profile,
      attachments,
    );
    const text = pdfText(buffer);
    expect(text).toContain("BESOIN D'AIDE OU DE SUPPORT ?");
    expect(text).toContain("Blocage sur la CI");
  });

  it("masque les éléments désactivés dans le rapport journalier", async () => {
    const buffer = await generateDailyPdf(
      report,
      profileWith({
        showCover: false,
        showToc: false,
        showConfidentiality: false,
        showVisa: false,
        showFooter: false,
        showPageNumbers: false,
        showContact: false,
        showStageInfo: false,
      }),
      attachments,
    );
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).not.toContain("RAPPORT DE STAGE");
    expect(text).not.toContain("Sommaire");
    expect(text).not.toContain("Document confidentiel");
    expect(text).not.toContain("LE STAGIAIRE");
    expect(text).not.toMatch(/Page \d+ \/ \d+/);
    expect(text).not.toContain("ada@example.test");
    expect(text).not.toContain("INFORMATIONS DU STAGE");
    expect(text).toContain("Rapport journalier");
    expect(text).toContain("DATE ET HORAIRES");
    expect(text).toContain("MISE À JOUR CLÉ");
  });

  it("gère l'absence de page de garde tout en conservant le sommaire", async () => {
    const buffer = await generateDailyPdf(
      report,
      profileWith({ showCover: false }),
      attachments,
    );
    const text = pdfText(buffer);
    expect(text).not.toContain("RAPPORT DE STAGE");
    expect(text).toContain("Sommaire");
    expect(text).toContain("Document confidentiel");
    expect(text).toContain("Page 1 /");
  });

  it("applique les styles, couleurs, alignements et dispositions", async () => {
    for (const style of [
      "ifnti",
      "classique",
      "moderne",
      "minimal",
      "academique",
    ] as const) {
      const buffer = await generateDailyPdf(
        report,
        profileWith({
          style,
          accentColor: "#047857",
          alignment: "center",
          layout: "compact",
        }),
        attachments,
      );
      expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
      const text = pdfText(buffer);
      expect(text).toContain("Rapport journalier");
      if (style === "academique") {
        expect(text).toContain("Times");
      } else {
        expect(text).toContain("Helvetica");
      }
    }

    const justified = await generateDailyPdf(
      report,
      profileWith({
        style: "minimal",
        alignment: "justify",
        layout: "editorial",
      }),
      attachments,
    );
    expect(justified.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdfText(justified)).toContain("Sommaire");
  });

  it("applique les nouvelles options : police, filigrane, pied de page et numérotation", async () => {
    const buffer = await generateDailyPdf(
      report,
      profileWith({
        style: "ifnti",
        fontFamily: "courier",
        secondaryColor: "#0f766e",
        watermarkText: "Brouillon interne",
        footerText: "Journal de stage 2026",
        showPageNumbers: false,
      }),
      attachments,
    );
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).toContain("Courier");
    expect(text).toContain("BROUILLON INTERNE");
    expect(text).toContain("Journal de stage 2026");
    expect(text).not.toMatch(/Page \d+ \/ \d+/);
    expect(text).toContain("Rapport journalier");

    const numberedOnly = await generateDailyPdf(
      report,
      profileWith({
        showFooter: false,
        showPageNumbers: true,
      }),
      attachments,
    );
    const numberedText = pdfText(numberedOnly);
    expect(numberedText).toContain("Page 1 /");
    expect(numberedText).not.toContain("rapMake — Journal de stage");

    const tone = await generateDailyPdf(
      report,
      profileWith({
        style: "ifnti",
        coverTone: "dark",
        logoSize: "large",
      }),
      attachments,
    );
    expect(tone.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdfText(tone)).toContain("Rapport journalier");
  });

  it("applique les préférences aux autres documents PDF", async () => {
    const themed = profileWith({
      style: "moderne",
      accentColor: "#047857",
      showCover: false,
      showToc: false,
      showConfidentiality: false,
      showVisa: false,
      showFooter: false,
      showPageNumbers: false,
    });

    const weekly = await generateWeeklyPdf(
      [report],
      themed,
      "2026-03-02",
      "2026-03-06",
      1,
      attachments,
    );
    const weeklyText = pdfText(weekly);
    expect(weeklyText).toContain("Rapport hebdomadaire");
    expect(weeklyText).not.toContain("Sommaire");
    expect(weeklyText).not.toContain("Document confidentiel");
    expect(weeklyText).not.toContain("LE STAGIAIRE");
    expect(weeklyText).not.toMatch(/Page \d+ \/ \d+/);

    const synthesis = await generateSynthesisPdf(synthesisData, themed);
    const synthesisText = pdfText(synthesis);
    expect(synthesisText).toContain("Bilan de stage");
    expect(synthesisText).not.toContain("Sommaire");
    expect(synthesisText).not.toContain("LE STAGIAIRE");
    expect(synthesisText).not.toMatch(/Page \d+ \/ \d+/);

    const timesheet = buildTimesheet("2026-03", [report], []);
    const timesheetBuffer = await generateTimesheetPdf(timesheet, themed);
    const timesheetText = pdfText(timesheetBuffer);
    expect(timesheetText).toContain("Relev");
    expect(timesheetText).not.toContain("Document confidentiel");
    expect(timesheetText).not.toContain("LE STAGIAIRE");
    expect(timesheetText).not.toMatch(/Page \d+ \/ \d+/);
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
    const buffer = await generateSynthesisPdf(synthesisData, profile);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(buffer);
    expect(text).toContain("Bilan de stage");
    expect(text).toContain("Document confidentiel");
    expect(text).toContain("LE STAGIAIRE");
    expect(text).toContain("Charles Babbage");
    expect(text).toContain("Page 1 /");

    const empty = await generateSynthesisPdf(
      {
        ...synthesisData,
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
