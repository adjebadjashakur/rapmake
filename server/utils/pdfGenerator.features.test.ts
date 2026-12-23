// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Attachment, Profile, Report } from "../db/schema";

// PNG 1×1 RGB valide (compressé avec zlib), intégrable dans jsPDF.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
);

let storage: typeof import("../storage/fileStorage");
let pdf: typeof import("./pdfGenerator");
let uploadDir: string;

beforeAll(async () => {
  uploadDir = mkdtempSync(join(tmpdir(), "rapmaker-pdf-features-"));
  process.env["UPLOAD_DIR"] = uploadDir;
  storage = await import("../storage/fileStorage");
  pdf = await import("./pdfGenerator");
});

afterAll(() => {
  rmSync(uploadDir, { recursive: true, force: true });
});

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
  companyLogo: null,
  schoolLogo: null,
  pdfSettings: null,
  signatureName: "Ada Lovelace",
  signatureRole: "Ingénieure",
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
  keyUpdate: "Intégration des images",
  summary: "Mise en page du rapport.",
  tasks: ["PDF"],
  technologies: ["TypeScript"],
  difficulties: null,
  solutions: null,
  tomorrowPlan: null,
  needsHelp: false,
  helpDetails: null,
  comments: null,
  projectId: null,
  customFields: {},
  includeSignature: true,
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

describe("PDF : images et signature", () => {
  it("encadre les images des pièces jointes et la signature du profil", async () => {
    const signature = storage.saveFile(PNG_1X1, "signatures", "signature.png");
    const attachmentFile = storage.saveFile(PNG_1X1, report.id, "capture.png");
    const attachment = {
      id: "33333333-3333-4333-8333-333333333333",
      reportId: report.id,
      fileName: "capture.png",
      fileType: "image/png",
      fileSize: PNG_1X1.length,
      filePath: attachmentFile.relativePath,
      createdAt: new Date("2026-03-02T17:05:00Z"),
    } satisfies Attachment;

    const buffer = await pdf.generateDailyPdf(
      report,
      { ...profile, signatureImage: signature.relativePath },
      [attachment],
    );
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = buffer.toString("latin1");
    expect(text).toContain("Visas");
    expect(text).not.toContain("SIGNATURE ÉLECTRONIQUE");
    expect(text).not.toContain("Signature électronique - rapMake");
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("Ingénieure");
    expect(text).toContain("lundi 2 mars 2026");
    expect(text).toContain("APERÇU DE L'IMAGE");
    expect(text).toContain("capture.png");
    expect(text).not.toContain("FICHIER INCLUS DANS LE RAPPORT");
    expect(text).toContain("Document généré avec rapMake.");
    const images = text.match(/\/Subtype \/Image/g) ?? [];
    expect(images.length).toBeGreaterThanOrEqual(1);
  });

  it("intègre l'image de la pièce jointe sans signature", async () => {
    const attachmentFile = storage.saveFile(PNG_1X1, report.id, "capture.png");
    const buffer = await pdf.generateDailyPdf(
      { ...report, includeSignature: false },
      profile,
      [
        {
          id: "55555555-5555-4555-8555-555555555555",
          reportId: report.id,
          fileName: "capture.png",
          fileType: "image/png",
          fileSize: PNG_1X1.length,
          filePath: attachmentFile.relativePath,
          createdAt: new Date("2026-03-02T17:05:00Z"),
        },
      ],
    );
    const text = buffer.toString("latin1");
    expect(text).toContain("APERÇU DE L'IMAGE");
    expect(text).toMatch(/\/Subtype \/Image/);
    expect(text).toContain("Document généré avec rapMake.");
  });

  it("renseigne la date et la signature dans les visas sans image de profil", async () => {
    const buffer = await pdf.generateDailyPdf(
      { ...report, includeSignature: true },
      profile,
      [],
    );
    const text = buffer.toString("latin1");
    expect(text).not.toContain("SIGNATURE ÉLECTRONIQUE");
    expect(text).not.toContain("Signature électronique - rapMake");
    expect(text).toContain("LE STAGIAIRE");
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("Ingénieure");
    expect(text).toContain("lundi 2 mars 2026");
    expect(text).toContain("Signature");
    expect(text).not.toMatch(/\/Subtype \/Image/);
  });

  it("affiche les signatures distinctes du stagiaire et du maître de stage", async () => {
    const intern = storage.saveFile(PNG_1X1, "signatures", "signature.png");
    const supervisor = storage.saveFile(
      PNG_1X1,
      "signatures",
      "signature-maitre.png",
    );
    const profileWithSignatures = {
      ...profile,
      signatureImage: intern.relativePath,
      supervisorSignatureName: "Charles Babbage",
      supervisorSignatureRole: "Directeur technique",
      supervisorSignatureImage: supervisor.relativePath,
    };
    const both = await pdf.generateDailyPdf(
      {
        ...report,
        includeSignature: true,
        includeSupervisorSignature: true,
        supervisorSignerName: "Charles Babbage",
        supervisorSignerRole: "Directeur technique",
        supervisorSignatureDate: "2026-03-04",
      },
      profileWithSignatures,
      [],
    );
    const bothText = both.toString("latin1");
    expect(bothText).not.toContain("SIGNATURE ÉLECTRONIQUE");
    expect(bothText).not.toContain("Signature électronique - rapMake");
    expect(bothText).toContain("LE STAGIAIRE");
    expect(bothText).toContain("LE MAÎTRE DE STAGE");
    expect(bothText).toContain("Ada Lovelace");
    expect(bothText).toContain("Ingénieure");
    expect(bothText).toContain("lundi 2 mars 2026");
    expect(bothText).toContain("Charles Babbage");
    expect(bothText).toContain("Directeur technique");
    expect(bothText).toContain("mercredi 4 mars 2026");
    expect(bothText).toMatch(/\/Subtype \/Image/);
    expect(bothText).toContain("Document généré avec rapMake.");

    const supervisorOnly = await pdf.generateDailyPdf(
      {
        ...report,
        includeSignature: false,
        includeSupervisorSignature: true,
      },
      profileWithSignatures,
      [],
    );
    const supervisorText = supervisorOnly.toString("latin1");
    expect(supervisorText).not.toContain("SIGNATURE ÉLECTRONIQUE");
    expect(supervisorText).not.toContain("Signature électronique - rapMake");
    expect(supervisorText).toContain("LE MAÎTRE DE STAGE");
    expect(supervisorText).toMatch(/\/Subtype \/Image/);
    // Sans nom explicite, le profil fournit le nom du maître de stage.
    expect(supervisorText).toContain("Charles Babbage");
    expect(supervisorText).toContain("Directeur technique");
    expect(supervisorText).toContain("lundi 2 mars 2026");
  });

  it("regroupe les signatures de la semaine depuis leurs rapports respectifs", async () => {
    const internReport = {
      ...report,
      reportDate: "2026-03-02",
      includeSignature: true,
      signerName: "Ada Lovelace",
      signerRole: "Ingénieure",
      signatureDate: "2026-03-02",
      includeSupervisorSignature: false,
    };
    const supervisorReport = {
      ...report,
      id: "77777777-7777-4777-8777-777777777777",
      reportDate: "2026-03-04",
      includeSignature: false,
      includeSupervisorSignature: true,
      supervisorSignerName: "Charles Babbage",
      supervisorSignerRole: "Directeur technique",
      supervisorSignatureDate: "2026-03-04",
    };
    const buffer = await pdf.generateWeeklyPdf(
      [internReport, supervisorReport],
      profile,
      "2026-03-02",
      "2026-03-06",
      1,
      [],
    );
    const text = buffer.toString("latin1");
    expect(text).not.toContain("SIGNATURE ÉLECTRONIQUE");
    expect(text).not.toContain("Signature électronique - rapMake");
    expect(text).toContain("LE STAGIAIRE");
    expect(text).toContain("LE MAÎTRE DE STAGE");
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("Charles Babbage");
    expect(text).toContain("lundi 2 mars 2026");
    expect(text).toContain("mercredi 4 mars 2026");
    expect(text).toContain("Document généré avec rapMake.");
  });

  it("présente les pièces jointes non-images comme document joint", async () => {
    const pdfBuffer = Buffer.from("%PDF-1.4\n% contenu de test\n");
    const attachmentFile = storage.saveFile(
      pdfBuffer,
      report.id,
      "compte-rendu.pdf",
    );
    const buffer = await pdf.generateDailyPdf(report, profile, [
      {
        id: "88888888-8888-4888-8888-888888888888",
        reportId: report.id,
        fileName: "compte-rendu.pdf",
        fileType: "application/pdf",
        fileSize: pdfBuffer.length,
        filePath: attachmentFile.relativePath,
        createdAt: new Date("2026-03-02T17:05:00Z"),
      },
    ]);
    const text = buffer.toString("latin1");
    expect(text).toContain("DOCUMENT JOINT");
    expect(text).toContain("compte-rendu.pdf");
    expect(text).toContain("application/pdf");
    expect(text).toContain("Ce document accompagne le rapport.");
    expect(text).toContain("lundi 2 mars 2026");
    expect(text).not.toContain("APERÇU DE L'IMAGE");
    expect(text).not.toContain("FICHIER INCLUS DANS LE RAPPORT");
    expect(text).not.toMatch(/\/Subtype \/Image/);
    expect(text).toContain("Document généré avec rapMake.");
  });

  it("n'ajoute rien pour une pièce jointe absente du disque", async () => {
    const buffer = await pdf.generateDailyPdf(report, profile, [
      {
        id: "44444444-4444-4444-8444-444444444444",
        reportId: report.id,
        fileName: "disparue.png",
        fileType: "image/png",
        fileSize: 10,
        filePath: `${report.id}/absente.png`,
        createdAt: new Date("2026-03-02T17:05:00Z"),
      },
    ]);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const text = buffer.toString("latin1");
    expect(text).toContain("Pièce jointe");
    expect(text).toContain("disparue.png");
    expect(text).not.toMatch(/\/Subtype \/Image/);
  });
});
