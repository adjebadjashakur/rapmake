// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Profile, Report } from "../db/schema";
import { DEFAULT_PDF_SETTINGS } from "./pdfTheme";

// PNG 1×1 RGB valide (compressé avec zlib), suffisant pour jsPDF.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
);

let storage: typeof import("../storage/fileStorage");
let pdf: typeof import("./pdfGenerator");
let uploadDir: string;

beforeAll(async () => {
  uploadDir = mkdtempSync(join(tmpdir(), "rapmaker-pdf-logo-"));
  process.env["UPLOAD_DIR"] = uploadDir;
  storage = await import("../storage/fileStorage");
  pdf = await import("./pdfGenerator");
});

afterAll(() => {
  rmSync(uploadDir, { recursive: true, force: true });
});

describe("PDF avec logos", () => {
  it("intègre les logos de l'établissement et de l'entreprise", async () => {
    const school = storage.saveLogo(PNG_1X1, "school", "ecole.png");
    const company = storage.saveLogo(PNG_1X1, "company", "entreprise.png");

    const profile = {
      id: "11111111-1111-4111-8111-111111111111",
      firstName: "Ada",
      lastName: "Lovelace",
      email: null,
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
      remotePolicy: null,
      companyLogo: company.relativePath,
      schoolLogo: school.relativePath,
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
      tasks: ["Développement"],
      technologies: ["TypeScript"],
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
      status: "termine",
      createdAt: new Date("2026-03-02T17:00:00Z"),
      updatedAt: new Date("2026-03-02T17:00:00Z"),
    } satisfies Report;

    const buffer = await pdf.generateDailyPdf(report, profile, []);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = buffer.toString("latin1");
    // Les images sont intégrées comme objets XObject.
    expect(text).toMatch(/\/Subtype \/Image/);
    expect(text).toContain("Page 1 /");

    // Un logo manquant sur le disque ne doit pas empêcher la génération.
    const broken = await pdf.generateDailyPdf(
      report,
      { ...profile, companyLogo: "logos/absent.png", schoolLogo: null },
      [],
    );
    expect(broken.subarray(0, 5).toString()).toBe("%PDF-");

    // Les logos peuvent être masqués depuis les préférences PDF.
    const hidden = await pdf.generateDailyPdf(
      report,
      {
        ...profile,
        pdfSettings: { ...DEFAULT_PDF_SETTINGS, showLogos: false },
      },
      [],
    );
    const hiddenText = hidden.toString("latin1");
    expect(hiddenText).not.toMatch(/\/Subtype \/Image/);
    expect(hiddenText).toContain("Page 1 /");
  });
});
