// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";

import { backupRestoreSchema, reportCreateSchema } from "./validation";

// PNG 1×1 RGB valide (compressé avec zlib), utilisable comme logo.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
);

function readZip(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  let offset = 0;
  while (
    offset + 30 <= buffer.length &&
    buffer.readUInt32LE(offset) === 0x04034b50
  ) {
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const path = buffer
      .subarray(offset + 30, offset + 30 + nameLength)
      .toString("utf8");
    const dataStart = offset + 30 + nameLength + extraLength;
    const payload = buffer.subarray(dataStart, dataStart + compressedSize);
    entries.set(
      path,
      method === 8 ? inflateRawSync(payload) : Buffer.from(payload),
    );
    offset = dataStart + compressedSize;
  }
  return entries;
}

const testDbUrl = process.env["TEST_DATABASE_URL"];

describe.skipIf(!testDbUrl)("services (PostgreSQL)", () => {
  let services: typeof import("./services");
  let client: typeof import("./db/client");
  let storage: typeof import("./storage/fileStorage");
  let uploadDir: string;

  beforeAll(async () => {
    process.env["DATABASE_URL"] = testDbUrl;
    uploadDir = mkdtempSync(join(tmpdir(), "rapmaker-integration-"));
    process.env["UPLOAD_DIR"] = uploadDir;
    client = await import("./db/client");
    services = await import("./services");
    storage = await import("./storage/fileStorage");
    // Déclenche l'application des migrations sur la base de test.
    await services.getProfile();
  });

  beforeEach(async () => {
    await client
      .getPool()
      .query(
        "TRUNCATE TABLE attachments, reports, report_templates, profiles, stage_documents, stage_milestones, stage_days, projects CASCADE",
      );
  });

  afterAll(async () => {
    await client?.closePool().catch(() => {});
    if (uploadDir) rmSync(uploadDir, { recursive: true, force: true });
  });

  const sampleReport = (overrides: Record<string, unknown> = {}) =>
    reportCreateSchema.parse({
      reportDate: "2026-03-02",
      keyUpdate: "Développement API",
      tasks: ["Développement"],
      technologies: ["TypeScript"],
      status: "termine",
      ...overrides,
    });

  it("enregistre et met à jour le profil", async () => {
    const created = await services.saveProfile({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.test",
    });
    expect(created.id).toBeTruthy();
    expect(created.firstName).toBe("Ada");

    const updated = await services.saveProfile({ lastName: "Byron" });
    expect(updated.id).toBe(created.id);
    expect(updated.firstName).toBe("Ada");
    expect(updated.lastName).toBe("Byron");
    expect(updated.email).toBe("ada@example.test");
  });

  it("enregistre les préférences d'apparence PDF du profil", async () => {
    const pdfSettings = {
      style: "ifnti" as const,
      accentColor: "#1870d8",
      secondaryColor: "#e04018",
      alignment: "justify" as const,
      layout: "editorial" as const,
      fontFamily: "courier" as const,
      coverTone: "light" as const,
      logoSize: "large" as const,
      watermarkText: "Brouillon interne",
      footerText: "Journal de stage 2026",
      showCover: true,
      showToc: false,
      showLogos: false,
      showStageInfo: true,
      showConfidentiality: false,
      showVisa: true,
      showFooter: true,
      showPageNumbers: false,
      showContact: false,
    };
    const saved = await services.saveProfile({
      firstName: "Ada",
      lastName: "Lovelace",
      pdfSettings,
    });
    expect(saved.pdfSettings).toEqual(pdfSettings);

    const updated = await services.saveProfile({ firstName: "Augusta" });
    expect(updated.firstName).toBe("Augusta");
    expect(updated.pdfSettings).toEqual(pdfSettings);
  });

  it("gère les rapports, les doublons de date et les filtres", async () => {
    const first = await services.createReport(sampleReport());
    const second = await services.createReport(
      sampleReport({
        reportDate: "2026-03-05",
        keyUpdate: "Correction de bugs",
        status: "brouillon",
      }),
    );

    let duplicateError: unknown = null;
    try {
      await services.createReport(sampleReport({ keyUpdate: "Doublon" }));
    } catch (error) {
      duplicateError = error;
    }
    expect(duplicateError).not.toBeNull();
    expect(services.isUniqueViolation(duplicateError)).toBe(true);

    const all = await services.getReports();
    expect(all.map((report) => report.id)).toEqual([second.id, first.id]);

    const range = await services.getReports({
      from: "2026-03-01",
      to: "2026-03-03",
    });
    expect(range).toHaveLength(1);
    expect(range[0]?.id).toBe(first.id);

    const drafts = await services.getReports({ status: "brouillon" });
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.id).toBe(second.id);

    const search = await services.getReports({ q: "correction" });
    expect(search).toHaveLength(1);
    expect(search[0]?.id).toBe(second.id);

    const updated = await services.updateReport(first.id, {
      status: "archive",
      summary: "Résumé mis à jour",
    });
    expect(updated?.status).toBe("archive");
    expect(updated?.keyUpdate).toBe("Développement API");

    expect(await services.deleteReport(first.id)).toBe(true);
    expect(await services.deleteReport(first.id)).toBe(false);
    expect(await services.getReport(first.id)).toBeNull();
  });

  it("gère les modèles en base", async () => {
    const template = await services.createReportTemplate({
      name: "Développement web",
      tasks: ["Intégration"],
      technologies: ["React"],
    });
    expect(template.name).toBe("Développement web");
    const list = await services.getReportTemplates();
    expect(list.map((item) => item.id)).toContain(template.id);
    expect(await services.deleteReportTemplate(template.id)).toBe(true);
    expect(await services.deleteReportTemplate(template.id)).toBe(false);
  });

  it("envoie, télécharge et supprime une pièce jointe", async () => {
    const report = await services.createReport(sampleReport());
    const attachment = await services.uploadAttachment(report.id, {
      buffer: Buffer.from("contenu-image"),
      originalName: "capture.png",
      mimeType: "image/png",
      size: 13,
    });

    const list = await services.getAttachments(report.id);
    expect(list.map((item) => item.id)).toEqual([attachment.id]);

    const downloaded = await services.downloadAttachment(attachment.id);
    expect(downloaded?.buffer.toString()).toBe("contenu-image");

    expect(await services.deleteAttachment(attachment.id)).toBe(true);
    expect(await services.deleteAttachment(attachment.id)).toBe(false);
    expect(await services.downloadAttachment(attachment.id)).toBeNull();
    expect(storage.getFileBuffer(attachment.filePath)).toBeNull();
  });

  it("exporte et restaure une sauvegarde complète (v5)", async () => {
    const savedProfile = await services.saveProfile({
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace@example.test",
      school: "Université de Paris",
      diploma: "Master informatique",
      pedagogicalTutor: "Marie Curie",
      weeklyHours: 35,
      targetHours: 490,
      remotePolicy: "Télétravail possible 1 jour par semaine",
      signatureName: "Grace Hopper",
      signatureRole: "Amirale",
      supervisorSignatureName: "Charles Babbage",
      supervisorSignatureRole: "Directeur technique",
      reportConfig: {
        chapters: [
          {
            id: "custom_stack",
            label: "Stack du projet",
            type: "list",
            enabled: true,
          },
        ],
      },
      pdfSettings: {
        style: "moderne",
        accentColor: "#047857",
        alignment: "center",
        layout: "compact",
        showCover: false,
        showToc: true,
        showLogos: false,
        showStageInfo: true,
        showConfidentiality: false,
        showVisa: true,
        showFooter: false,
        showContact: false,
      },
    });
    expect(savedProfile.school).toBe("Université de Paris");
    expect(savedProfile.weeklyHours).toBe(35);
    expect(savedProfile.targetHours).toBe(490);
    expect(savedProfile.pdfSettings?.style).toBe("moderne");

    await services.uploadProfileLogo("school", {
      buffer: PNG_1X1,
      originalName: "ecole.png",
      mimeType: "image/png",
      size: PNG_1X1.length,
    });
    const companyLogo = await services.uploadProfileLogo("company", {
      buffer: PNG_1X1,
      originalName: "entreprise.png",
      mimeType: "image/png",
      size: PNG_1X1.length,
    });
    const profileWithSignature = await services.uploadProfileSignature({
      buffer: PNG_1X1,
      originalName: "signature.png",
      mimeType: "image/png",
      size: PNG_1X1.length,
    });
    const oldSignaturePath = profileWithSignature.signatureImage;
    expect(oldSignaturePath).toBeTruthy();
    const profileWithSupervisorSignature =
      await services.uploadProfileSignature(
        {
          buffer: PNG_1X1,
          originalName: "signature-maitre.png",
          mimeType: "image/png",
          size: PNG_1X1.length,
        },
        "supervisor",
      );
    const oldSupervisorSignaturePath =
      profileWithSupervisorSignature.supervisorSignatureImage;
    expect(oldSupervisorSignaturePath).toBeTruthy();

    const project = await services.createProject({
      name: "Projet Alpha",
      code: "ALPHA",
      description: "Refonte du portail",
      color: "#2563eb",
      archived: false,
    });
    const report = await services.createReport(
      sampleReport({
        projectId: project.id,
        customFields: {
          custom_stack: ["React", "Vitest"],
        },
        includeSignature: true,
        signerName: "Ada Lovelace",
        signerRole: "Ingénieure",
        signatureDate: "2026-03-02",
        includeSupervisorSignature: true,
        supervisorSignerName: "Charles Babbage",
        supervisorSignerRole: "Directeur technique",
        supervisorSignatureDate: "2026-03-03",
      }),
    );
    await services.createReport(
      sampleReport({ reportDate: "2026-03-03", status: "brouillon" }),
    );
    const attachment = await services.uploadAttachment(report.id, {
      buffer: Buffer.from("piece-jointe"),
      originalName: "note.txt",
      mimeType: "text/plain",
      size: 12,
    });
    await services.createReportTemplate({
      name: "Modèle sauvegardé",
      tasks: ["Tests"],
      technologies: ["Vitest"],
    });
    const stageDocument = await services.createStageDocument({
      name: "Convention de stage",
      category: "convention",
      status: "en_cours",
      dueDate: "2026-03-10",
      notes: "À signer",
    });
    const conventionBuffer = Buffer.from("convention-pdf");
    await services.uploadStageDocumentFile(stageDocument.id, {
      buffer: conventionBuffer,
      originalName: "convention.pdf",
      mimeType: "application/pdf",
      size: conventionBuffer.length,
    });
    const milestone = await services.createStageMilestone({
      title: "Premier livrable",
      description: "API de facturation",
      dueDate: "2026-04-01",
      status: "en_cours",
      progress: 40,
    });
    await services.upsertStageDay({
      dayDate: "2026-03-06",
      kind: "conge",
      note: "Congé posé",
    });
    const backup = await services.createBackup();
    expect(backup.formatVersion).toBe(5);
    expect(backup.profile?.pdfSettings).toMatchObject({
      style: "moderne",
      accentColor: "#047857",
      layout: "compact",
      showCover: false,
      showLogos: false,
      showFooter: false,
      showContact: false,
    });
    expect(backup.profile?.reportConfig).toMatchObject({
      chapters: [
        {
          id: "custom_stack",
          label: "Stack du projet",
          type: "list",
          enabled: true,
        },
      ],
    });
    expect(backup.projects).toEqual([
      expect.objectContaining({
        id: project.id,
        name: "Projet Alpha",
        code: "ALPHA",
        description: "Refonte du portail",
        color: "#2563eb",
        archived: false,
      }),
    ]);
    expect(backup.signature?.contentBase64).toBe(PNG_1X1.toString("base64"));
    expect(backup.supervisorSignature?.contentBase64).toBe(
      PNG_1X1.toString("base64"),
    );
    expect(backup.profile).toMatchObject({
      signatureName: "Grace Hopper",
      supervisorSignatureName: "Charles Babbage",
      supervisorSignatureRole: "Directeur technique",
    });
    expect(backup.templates).toHaveLength(1);
    expect(backup.reports).toHaveLength(2);
    expect(backup.logos.school?.contentBase64).toBe(PNG_1X1.toString("base64"));
    expect(backup.logos.company?.contentBase64).toBe(
      PNG_1X1.toString("base64"),
    );
    expect(backup.stageDocuments).toHaveLength(1);
    expect(backup.stageDocuments[0]).toMatchObject({
      name: "Convention de stage",
      status: "en_cours",
      fileName: "convention.pdf",
      contentBase64: conventionBuffer.toString("base64"),
    });
    expect(backup.stageMilestones[0]).toMatchObject({
      id: milestone.id,
      title: "Premier livrable",
      progress: 40,
    });
    expect(backup.stageDays[0]).toMatchObject({
      dayDate: "2026-03-06",
      kind: "conge",
    });
    const backedUpReport = backup.reports.find((item) => item.id === report.id);
    expect(backedUpReport?.attachments[0]?.id).toBe(attachment.id);
    expect(backedUpReport).toMatchObject({
      projectId: project.id,
      customFields: { custom_stack: ["React", "Vitest"] },
      includeSignature: true,
      signerName: "Ada Lovelace",
      signerRole: "Ingénieure",
      signatureDate: "2026-03-02",
      includeSupervisorSignature: true,
      supervisorSignerName: "Charles Babbage",
      supervisorSignerRole: "Directeur technique",
      supervisorSignatureDate: "2026-03-03",
    });

    // Le JSON exporté doit être accepté tel quel par le schéma de restauration.
    const payload = backupRestoreSchema.parse(
      JSON.parse(JSON.stringify(backup)),
    );

    // On modifie les données puis on restaure.
    const extraReport = await services.createReport(
      sampleReport({ reportDate: "2026-04-01", keyUpdate: "À supprimer" }),
    );
    const extraAttachment = await services.uploadAttachment(extraReport.id, {
      buffer: Buffer.from("ancienne-piece"),
      originalName: "ancienne.txt",
      mimeType: "text/plain",
      size: 14,
    });
    await services.createReportTemplate({
      name: "Modèle à supprimer",
      tasks: [],
      technologies: [],
    });
    const extraProject = await services.createProject({
      name: "Projet à supprimer",
      color: "#000000",
      archived: false,
    });
    const oldLogoPath = companyLogo.companyLogo;
    expect(oldLogoPath).toBeTruthy();

    const result = await services.restoreBackup(payload);
    expect(result).toEqual({
      profileRestored: 1,
      projectsRestored: 1,
      reportsRestored: 2,
      attachmentsRestored: 1,
      templatesRestored: 1,
      logosRestored: 2,
      signatureRestored: 1,
      supervisorSignatureRestored: 1,
      stageDocumentsRestored: 1,
      stageMilestonesRestored: 1,
      stageDaysRestored: 1,
    });

    const restoredProfile = await services.getProfile();
    expect(restoredProfile?.firstName).toBe("Grace");
    expect(restoredProfile?.school).toBe("Université de Paris");
    expect(restoredProfile?.pdfSettings).toMatchObject({
      style: "moderne",
      accentColor: "#047857",
      alignment: "center",
      layout: "compact",
      showCover: false,
      showLogos: false,
      showFooter: false,
      showContact: false,
    });
    expect(restoredProfile?.companyLogo).toBeTruthy();
    expect(restoredProfile?.companyLogo).not.toBe(oldLogoPath);
    expect(restoredProfile?.signatureName).toBe("Grace Hopper");
    expect(restoredProfile?.signatureRole).toBe("Amirale");
    expect(restoredProfile?.supervisorSignatureName).toBe("Charles Babbage");
    expect(restoredProfile?.supervisorSignatureRole).toBe(
      "Directeur technique",
    );
    expect(restoredProfile?.reportConfig?.chapters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "custom_stack",
          label: "Stack du projet",
          type: "list",
          enabled: true,
        }),
      ]),
    );
    expect(restoredProfile?.signatureImage).toBeTruthy();
    expect(restoredProfile?.signatureImage).not.toBe(oldSignaturePath);
    expect(restoredProfile?.supervisorSignatureImage).toBeTruthy();
    expect(restoredProfile?.supervisorSignatureImage).not.toBe(
      oldSupervisorSignaturePath,
    );
    expect(storage.getFileBuffer(oldLogoPath ?? "")).toBeNull();
    expect(storage.getFileBuffer(oldSignaturePath ?? "")).toBeNull();
    expect(storage.getFileBuffer(oldSupervisorSignaturePath ?? "")).toBeNull();
    expect(storage.getFileBuffer(extraAttachment.filePath)).toBeNull();
    const restoredSignature = await services.getProfileSignature();
    expect(restoredSignature?.fileType).toBe("image/png");
    expect(restoredSignature?.buffer.equals(PNG_1X1)).toBe(true);
    const restoredSupervisorSignature =
      await services.getProfileSignature("supervisor");
    expect(restoredSupervisorSignature?.fileType).toBe("image/png");
    expect(restoredSupervisorSignature?.buffer.equals(PNG_1X1)).toBe(true);
    const restoredSchoolLogo = await services.getProfileLogo("school");
    expect(restoredSchoolLogo?.fileType).toBe("image/png");
    expect(restoredSchoolLogo?.buffer.equals(PNG_1X1)).toBe(true);

    const restoredProjects = await services.getProjects();
    expect(restoredProjects).toHaveLength(1);
    expect(restoredProjects[0]).toMatchObject({
      id: project.id,
      name: "Projet Alpha",
      code: "ALPHA",
      description: "Refonte du portail",
      color: "#2563eb",
      archived: false,
    });
    expect(restoredProjects.some((item) => item.id === extraProject.id)).toBe(
      false,
    );
    const restoredReports = await services.getReports();
    expect(restoredReports.map((item) => item.reportDate)).toEqual([
      "2026-03-03",
      "2026-03-02",
    ]);
    expect(restoredReports.find((item) => item.id === report.id)).toMatchObject(
      {
        projectId: project.id,
        customFields: { custom_stack: ["React", "Vitest"] },
        includeSignature: true,
        signerName: "Ada Lovelace",
        signerRole: "Ingénieure",
        signatureDate: "2026-03-02",
        includeSupervisorSignature: true,
        supervisorSignerName: "Charles Babbage",
        supervisorSignerRole: "Directeur technique",
        supervisorSignatureDate: "2026-03-03",
      },
    );
    const restoredTemplates = await services.getReportTemplates();
    expect(restoredTemplates.map((item) => item.name)).toEqual([
      "Modèle sauvegardé",
    ]);
    const restoredAttachment = await services.downloadAttachment(attachment.id);
    expect(restoredAttachment?.buffer.toString()).toBe("piece-jointe");

    const restoredDocuments = await services.getStageDocuments();
    expect(restoredDocuments).toHaveLength(1);
    const restoredFile = await services.downloadStageDocumentFile(
      restoredDocuments[0]?.id ?? "",
    );
    expect(restoredFile?.buffer.toString()).toBe("convention-pdf");
    expect(restoredFile?.fileName).toBe("convention.pdf");

    const restoredMilestones = await services.getStageMilestones();
    expect(restoredMilestones[0]).toMatchObject({
      title: "Premier livrable",
      progress: 40,
    });
    const restoredDays = await services.getStageDays();
    expect(restoredDays[0]).toMatchObject({
      dayDate: "2026-03-06",
      kind: "conge",
    });
  });

  it("gère les projets, l'unicité des noms et la suppression", async () => {
    const alpha = await services.createProject({
      name: "Projet Alpha",
      code: "ALPHA",
      description: "Portail client",
      color: "#2563eb",
      archived: false,
    });
    expect(alpha).toMatchObject({
      name: "Projet Alpha",
      code: "ALPHA",
      description: "Portail client",
      color: "#2563eb",
      archived: false,
    });
    await expect(
      services.createProject({
        name: "  projet alpha ",
        color: "#000000",
        archived: false,
      }),
    ).rejects.toThrow(/porte déjà ce nom/);

    const beta = await services.createProject({
      name: "Projet Beta",
      code: null,
      description: null,
      color: "#16a34a",
      archived: false,
    });
    await expect(
      services.updateProject(beta.id, { name: "PROJET ALPHA" }),
    ).rejects.toThrow(/porte déjà ce nom/);
    const archived = await services.updateProject(alpha.id, {
      archived: true,
      code: "P1",
    });
    expect(archived).toMatchObject({
      id: alpha.id,
      archived: true,
      code: "P1",
    });
    const list = await services.getProjects();
    expect(list.map((project) => project.id)).toEqual([beta.id, alpha.id]);

    const report = await services.createReport(
      sampleReport({ projectId: alpha.id }),
    );
    expect(report.projectId).toBe(alpha.id);
    await expect(
      services.createReport(
        sampleReport({
          reportDate: "2026-03-03",
          projectId: "99999999-9999-4999-8999-999999999999",
        }),
      ),
    ).rejects.toThrow(/Projet introuvable/);

    expect(await services.deleteProject(alpha.id)).toBe(true);
    expect(await services.deleteProject(alpha.id)).toBe(false);
    expect(await services.getProject(alpha.id)).toBeNull();
    expect((await services.getReport(report.id))?.projectId).toBeNull();
  });

  it("gère la signature électronique du profil", async () => {
    await services.saveProfile({
      firstName: "Ada",
      lastName: "Lovelace",
    });
    expect(await services.getProfileSignature()).toBeNull();

    const first = await services.uploadProfileSignature({
      buffer: PNG_1X1,
      originalName: "signature.png",
      mimeType: "image/png",
      size: PNG_1X1.length,
    });
    const firstPath = first.signatureImage;
    expect(firstPath).toBeTruthy();
    const loaded = await services.getProfileSignature();
    expect(loaded?.buffer.equals(PNG_1X1)).toBe(true);
    expect(loaded?.fileType).toBe("image/png");

    await expect(
      services.uploadProfileSignature({
        buffer: Buffer.from("<svg />"),
        originalName: "signature.svg",
        mimeType: "image/svg+xml",
        size: 7,
      }),
    ).rejects.toThrow(/Format de signature non autorisé/);
    await expect(
      services.uploadProfileSignature({
        buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
        originalName: "signature.png",
        mimeType: "image/png",
        size: 2 * 1024 * 1024 + 1,
      }),
    ).rejects.toThrow(/Signature trop volumineuse/);

    const jpeg = Buffer.from("signature-jpeg");
    const second = await services.uploadProfileSignature({
      buffer: jpeg,
      originalName: "signature.jpg",
      mimeType: "image/jpeg",
      size: jpeg.length,
    });
    expect(second.signatureImage).toBeTruthy();
    expect(second.signatureImage).not.toBe(firstPath);
    expect(storage.getFileBuffer(firstPath ?? "")).toBeNull();
    const replaced = await services.getProfileSignature();
    expect(replaced?.fileType).toBe("image/jpeg");
    expect(replaced?.buffer.equals(jpeg)).toBe(true);

    const cleared = await services.deleteProfileSignature();
    expect(cleared?.signatureImage).toBeNull();
    expect(storage.getFileBuffer(second.signatureImage ?? "")).toBeNull();
    expect(await services.getProfileSignature()).toBeNull();

    // La signature du maître de stage est stockée séparément.
    expect(await services.getProfileSignature("supervisor")).toBeNull();
    const supervisor = await services.uploadProfileSignature(
      {
        buffer: jpeg,
        originalName: "signature-maitre.jpg",
        mimeType: "image/jpeg",
        size: jpeg.length,
      },
      "supervisor",
    );
    expect(supervisor.supervisorSignatureImage).toBeTruthy();
    expect(supervisor.signatureImage).toBeNull();
    expect(await services.getProfileSignature()).toBeNull();
    const supervisorLoaded = await services.getProfileSignature("supervisor");
    expect(supervisorLoaded?.fileType).toBe("image/jpeg");
    expect(supervisorLoaded?.buffer.equals(jpeg)).toBe(true);

    const internAgain = await services.uploadProfileSignature({
      buffer: PNG_1X1,
      originalName: "signature.png",
      mimeType: "image/png",
      size: PNG_1X1.length,
    });
    expect(internAgain.signatureImage).toBeTruthy();
    expect(internAgain.supervisorSignatureImage).toBe(
      supervisor.supervisorSignatureImage,
    );

    const supervisorCleared =
      await services.deleteProfileSignature("supervisor");
    expect(supervisorCleared?.supervisorSignatureImage).toBeNull();
    expect(supervisorCleared?.signatureImage).toBe(internAgain.signatureImage);
    expect(
      storage.getFileBuffer(supervisor.supervisorSignatureImage ?? ""),
    ).toBeNull();
    expect(await services.getProfileSignature("supervisor")).toBeNull();
    expect((await services.getProfileSignature())?.buffer.equals(PNG_1X1)).toBe(
      true,
    );
  });

  it("autorise plusieurs rapports le même jour pour des projets distincts", async () => {
    const alpha = await services.createProject({
      name: "Projet Alpha",
      color: "#2563eb",
      archived: false,
    });
    const beta = await services.createProject({
      name: "Projet Beta",
      color: "#16a34a",
      archived: false,
    });
    const reportAlpha = await services.createReport(
      sampleReport({
        projectId: alpha.id,
        customFields: { custom_note: "Note Alpha" },
        includeSignature: true,
        signerName: "Ada Lovelace",
        signerRole: "Ingénieure",
        signatureDate: "2026-03-02",
      }),
    );
    const reportBeta = await services.createReport(
      sampleReport({ projectId: beta.id }),
    );
    const general = await services.createReport(sampleReport());

    let duplicateError: unknown = null;
    try {
      await services.createReport(sampleReport({ projectId: alpha.id }));
    } catch (error) {
      duplicateError = error;
    }
    expect(services.isUniqueViolation(duplicateError)).toBe(true);

    expect(
      await services.getReportByDate("2026-03-02", alpha.id),
    ).toMatchObject({ id: reportAlpha.id, projectId: alpha.id });
    expect(await services.getReportByDate("2026-03-02", beta.id)).toMatchObject(
      { id: reportBeta.id, projectId: beta.id },
    );
    expect(await services.getReportByDate("2026-03-02")).toMatchObject({
      id: general.id,
      projectId: null,
    });
    expect(
      (await services.getReports({ projectId: alpha.id })).map(
        (report) => report.id,
      ),
    ).toEqual([reportAlpha.id]);

    const updated = await services.updateReport(reportAlpha.id, {
      customFields: { custom_note: "Note modifiée" },
      includeSignature: false,
      signerName: "Grace Hopper",
      signerRole: "Amirale",
      signatureDate: "2026-03-04",
      includeSupervisorSignature: true,
      supervisorSignerName: "Charles Babbage",
      supervisorSignerRole: "Directeur technique",
      supervisorSignatureDate: "2026-03-05",
    });
    expect(updated).toMatchObject({
      customFields: { custom_note: "Note modifiée" },
      includeSignature: false,
      signerName: "Grace Hopper",
      signerRole: "Amirale",
      signatureDate: "2026-03-04",
      includeSupervisorSignature: true,
      supervisorSignerName: "Charles Babbage",
      supervisorSignerRole: "Directeur technique",
      supervisorSignatureDate: "2026-03-05",
    });
    const cleared = await services.updateReport(reportAlpha.id, {
      includeSupervisorSignature: false,
      supervisorSignerName: null,
      supervisorSignerRole: null,
      supervisorSignatureDate: null,
    });
    expect(cleared).toMatchObject({
      includeSupervisorSignature: false,
      supervisorSignerName: null,
      supervisorSignerRole: null,
      supervisorSignatureDate: null,
    });
  });

  it("restaure deux rapports le même jour pour deux projets distincts", async () => {
    const projectA = "11111111-1111-4111-8111-111111111111";
    const projectB = "22222222-2222-4222-8222-222222222222";
    const payload = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 4,
      projects: [
        { id: projectA, name: "Projet A", color: "#2563eb" },
        { id: projectB, name: "Projet B", color: "#16a34a" },
      ],
      reports: [
        { reportDate: "2026-03-02", projectId: projectA },
        { reportDate: "2026-03-02", projectId: projectB },
        { reportDate: "2026-03-02" },
      ],
    });
    const result = await services.restoreBackup(payload);
    expect(result.projectsRestored).toBe(2);
    expect(result.reportsRestored).toBe(3);
    const reports = await services.getReports();
    expect(reports).toHaveLength(3);
    expect(
      await services.getReportByDate("2026-03-02", projectA),
    ).not.toBeNull();
    expect(
      await services.getReportByDate("2026-03-02", projectB),
    ).not.toBeNull();
    expect(await services.getReportByDate("2026-03-02")).not.toBeNull();
  });

  it("refuse une sauvegarde incohérente sans modifier les données", async () => {
    await services.createReport(sampleReport());
    const duplicateDates = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 2,
      reports: [{ reportDate: "2026-03-02" }, { reportDate: "2026-03-02" }],
    });
    await expect(services.restoreBackup(duplicateDates)).rejects.toThrow(
      /plusieurs rapports pour la même date/,
    );

    const unsafeAttachment = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 2,
      reports: [
        {
          reportDate: "2026-03-09",
          attachments: [
            {
              fileName: "script.svg",
              fileType: "image/svg+xml",
              fileSize: 4,
              contentBase64: Buffer.from("<svg").toString("base64"),
            },
          ],
        },
      ],
    });
    await expect(services.restoreBackup(unsafeAttachment)).rejects.toThrow(
      /Type de fichier non autorisé/,
    );

    const unsafeLogo = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 3,
      logos: {
        company: {
          fileName: "logo.svg",
          fileType: "image/svg+xml",
          contentBase64: PNG_1X1.toString("base64"),
        },
      },
    });
    await expect(services.restoreBackup(unsafeLogo)).rejects.toThrow(
      /Format de logo non autorisé/,
    );

    const duplicateDays = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 3,
      stageDays: [
        { dayDate: "2026-03-09", kind: "conge" },
        { dayDate: "2026-03-09", kind: "absence" },
      ],
    });
    await expect(services.restoreBackup(duplicateDays)).rejects.toThrow(
      /plusieurs journées pour la même date/,
    );

    const unknownProject = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 4,
      reports: [
        {
          reportDate: "2026-03-10",
          projectId: "99999999-9999-4999-8999-999999999999",
        },
      ],
    });
    await expect(services.restoreBackup(unknownProject)).rejects.toThrow(
      /projet introuvable/,
    );

    const unsafeSignature = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 4,
      signature: {
        fileName: "signature.svg",
        fileType: "image/svg+xml",
        contentBase64: Buffer.from("<svg").toString("base64"),
      },
    });
    await expect(services.restoreBackup(unsafeSignature)).rejects.toThrow(
      /Format de signature non autorisé/,
    );

    const unsafeSupervisorSignature = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 5,
      supervisorSignature: {
        fileName: "signature-maitre.svg",
        fileType: "image/svg+xml",
        contentBase64: Buffer.from("<svg").toString("base64"),
      },
    });
    await expect(
      services.restoreBackup(unsafeSupervisorSignature),
    ).rejects.toThrow(/Format de signature non autorisé/);

    const reports = await services.getReports();
    expect(reports).toHaveLength(1);
    expect(reports[0]?.reportDate).toBe("2026-03-02");
    expect(await services.getProfile()).toBeNull();
  });

  it("gère les logos du profil (envoi, remplacement, suppression)", async () => {
    await services.saveProfile({ firstName: "Ada", lastName: "Lovelace" });
    expect(await services.getProfileLogo("school")).toBeNull();

    const first = await services.uploadProfileLogo("school", {
      buffer: PNG_1X1,
      originalName: "logo-ecole.png",
      mimeType: "image/png",
      size: PNG_1X1.length,
    });
    const firstPath = first.schoolLogo;
    expect(firstPath).toBeTruthy();
    expect(first.companyLogo).toBeNull();
    const loaded = await services.getProfileLogo("school");
    expect(loaded?.buffer.equals(PNG_1X1)).toBe(true);
    expect(loaded?.fileType).toBe("image/png");
    expect(loaded?.fileName.endsWith(".png")).toBe(true);

    const replacement = Buffer.from("jpeg-contenu");
    const second = await services.uploadProfileLogo("school", {
      buffer: replacement,
      originalName: "nouveau-logo.jpg",
      mimeType: "image/jpeg",
      size: replacement.length,
    });
    expect(second.schoolLogo).toBeTruthy();
    expect(second.schoolLogo).not.toBe(firstPath);
    expect(storage.getFileBuffer(firstPath ?? "")).toBeNull();
    expect((await services.getProfileLogo("school"))?.fileType).toBe(
      "image/jpeg",
    );

    const company = await services.uploadProfileLogo("company", {
      buffer: PNG_1X1,
      originalName: "logo-entreprise.png",
      mimeType: "image/png",
      size: PNG_1X1.length,
    });
    expect(company.companyLogo).toBeTruthy();
    expect(company.schoolLogo).toBe(second.schoolLogo);

    await expect(
      services.uploadProfileLogo("company", {
        buffer: Buffer.from("<svg />"),
        originalName: "logo.svg",
        mimeType: "image/svg+xml",
        size: 7,
      }),
    ).rejects.toThrow(/Format de logo non autorisé/);

    await expect(
      services.uploadProfileLogo("company", {
        buffer: PNG_1X1,
        originalName: "logo.png",
        mimeType: "image/png",
        size: 2 * 1024 * 1024 + 1,
      }),
    ).rejects.toThrow(/Logo trop volumineux/);

    const companyPath = company.companyLogo;
    const cleared = await services.deleteProfileLogo("company");
    expect(cleared?.companyLogo).toBeNull();
    expect(cleared?.schoolLogo).toBe(second.schoolLogo);
    expect(storage.getFileBuffer(companyPath ?? "")).toBeNull();
    expect(await services.getProfileLogo("company")).toBeNull();

    const schoolPath = second.schoolLogo;
    await services.deleteProfileLogo("school");
    expect(storage.getFileBuffer(schoolPath ?? "")).toBeNull();
    expect(await services.getProfileLogo("school")).toBeNull();
  });

  it("gère les documents de stage et leurs fichiers", async () => {
    const late = await services.createStageDocument({
      name: "Attestation de stage",
      category: "attestation",
      status: "a_faire",
      dueDate: "2026-05-01",
      notes: "À demander au RH",
    });
    const urgent = await services.createStageDocument({
      name: "Convention de stage",
      category: "convention",
      status: "a_faire",
      dueDate: "2026-03-15",
    });
    const noDate = await services.createStageDocument({
      name: "Check-list fin de stage",
      category: "checklist",
      status: "a_faire",
    });
    expect(late.status).toBe("a_faire");
    expect(late.notes).toBe("À demander au RH");
    expect(noDate.category).toBe("checklist");

    const list = await services.getStageDocuments();
    expect(list.map((item) => item.id)).toEqual([
      urgent.id,
      late.id,
      noDate.id,
    ]);

    const updated = await services.updateStageDocument(urgent.id, {
      status: "en_cours",
      name: "Convention signée",
    });
    expect(updated).toMatchObject({
      name: "Convention signée",
      status: "en_cours",
    });
    const unchanged = await services.updateStageDocument(urgent.id, {});
    expect(unchanged?.name).toBe("Convention signée");
    expect(await services.updateStageDocument(noDate.id, {})).not.toBeNull();
    expect(await services.getStageDocument(late.id)).not.toBeNull();

    const note = Buffer.from("notes-convention");
    const uploaded = await services.uploadStageDocumentFile(urgent.id, {
      buffer: note,
      originalName: "convention.txt",
      mimeType: "text/plain",
      size: note.length,
    });
    const firstFilePath = uploaded.filePath;
    expect(uploaded).toMatchObject({
      fileName: "convention.txt",
      fileType: "text/plain",
      fileSize: note.length,
    });
    expect(firstFilePath).toBeTruthy();
    const downloaded = await services.downloadStageDocumentFile(urgent.id);
    expect(downloaded?.buffer.toString()).toBe("notes-convention");
    expect(downloaded?.fileName).toBe("convention.txt");

    const pdf = Buffer.from("%PDF-1.4");
    const replaced = await services.uploadStageDocumentFile(urgent.id, {
      buffer: pdf,
      originalName: "convention.pdf",
      mimeType: "application/pdf",
      size: pdf.length,
    });
    expect(replaced.filePath).not.toBe(firstFilePath);
    expect(storage.getFileBuffer(firstFilePath ?? "")).toBeNull();
    expect(
      (await services.downloadStageDocumentFile(urgent.id))?.fileType,
    ).toBe("application/pdf");

    await expect(
      services.uploadStageDocumentFile(urgent.id, {
        buffer: Buffer.from("<svg />"),
        originalName: "malware.svg",
        mimeType: "image/svg+xml",
        size: 7,
      }),
    ).rejects.toThrow(/Type de fichier non autorisé/);
    await expect(
      services.uploadStageDocumentFile(urgent.id, {
        buffer: Buffer.from(""),
        originalName: "vide.txt",
        mimeType: "text/plain",
        size: 0,
      }),
    ).rejects.toThrow(/Fichier trop volumineux/);
    await expect(
      services.uploadStageDocumentFile("99999999-9999-4999-8999-999999999999", {
        buffer: Buffer.from("x"),
        originalName: "note.txt",
        mimeType: "text/plain",
        size: 1,
      }),
    ).rejects.toThrow(/Document introuvable/);

    const beforeDeleteFile = await services.getStageDocument(urgent.id);
    const cleared = await services.deleteStageDocumentFile(urgent.id);
    expect(cleared).toMatchObject({
      fileName: null,
      fileType: null,
      fileSize: null,
      filePath: null,
    });
    expect(storage.getFileBuffer(beforeDeleteFile?.filePath ?? "")).toBeNull();
    expect(await services.downloadStageDocumentFile(urgent.id)).toBeNull();
    expect(
      await services.deleteStageDocumentFile(
        "99999999-9999-4999-8999-999999999999",
      ),
    ).toBeNull();

    await services.uploadStageDocumentFile(late.id, {
      buffer: note,
      originalName: "attestation.txt",
      mimeType: "text/plain",
      size: note.length,
    });
    const lateWithFile = await services.getStageDocument(late.id);
    expect(await services.deleteStageDocument(late.id)).toBe(true);
    expect(storage.getFileBuffer(lateWithFile?.filePath ?? "")).toBeNull();
    expect(await services.deleteStageDocument(late.id)).toBe(false);
    expect(await services.getStageDocument(late.id)).toBeNull();
  });

  it("gère les jalons de stage", async () => {
    const first = await services.createStageMilestone({
      title: "Analyse du besoin",
      status: "a_faire",
      progress: 0,
      dueDate: "2026-03-20",
    });
    expect(first).toMatchObject({
      status: "a_faire",
      progress: 0,
      description: null,
    });
    const second = await services.createStageMilestone({
      title: "Premier livrable",
      description: "Module de facturation",
      dueDate: "2026-04-10",
      status: "en_cours",
      progress: 30,
    });

    const list = await services.getStageMilestones();
    expect(list.map((item) => item.id)).toEqual([first.id, second.id]);
    expect(await services.getStageMilestone(second.id)).toMatchObject({
      progress: 30,
    });

    const updated = await services.updateStageMilestone(second.id, {
      status: "termine",
      progress: 100,
    });
    expect(updated).toMatchObject({ status: "termine", progress: 100 });
    expect((await services.updateStageMilestone(second.id, {}))?.progress).toBe(
      100,
    );
    expect(await services.deleteStageMilestone(first.id)).toBe(true);
    expect(await services.deleteStageMilestone(first.id)).toBe(false);
    expect(await services.getStageMilestone(first.id)).toBeNull();
  });

  it("gère les journées de stage et le relevé mensuel", async () => {
    const reportOne = await services.createReport(
      sampleReport({
        reportDate: "2026-03-02",
        startTime: "08:30",
        endTime: "17:00",
      }),
    );
    const reportTwo = await services.createReport(
      sampleReport({
        reportDate: "2026-03-03",
        startTime: "09:00",
        endTime: "17:00",
      }),
    );

    const remoteDay = await services.upsertStageDay({
      dayDate: "2026-03-03",
      kind: "teletravail",
      note: "Télétravail",
    });
    expect(remoteDay).toMatchObject({
      dayDate: "2026-03-03",
      kind: "teletravail",
      note: "Télétravail",
    });
    const sameDay = await services.upsertStageDay({
      dayDate: "2026-03-03",
      kind: "presentiel",
      note: null,
    });
    expect(sameDay.id).toBe(remoteDay.id);
    expect(sameDay.kind).toBe("presentiel");

    await services.upsertStageDay({
      dayDate: "2026-03-04",
      kind: "absence",
      note: "Maladie",
    });
    await services.upsertStageDay({ dayDate: "2026-03-05", kind: "conge" });
    await services.upsertStageDay({ dayDate: "2026-04-01", kind: "ferie" });

    const marchDays = await services.getStageDays({
      from: "2026-03-01",
      to: "2026-03-31",
    });
    expect(marchDays.map((day) => day.dayDate)).toEqual([
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
    ]);
    expect(await services.getStageDays()).toHaveLength(4);

    const timesheet = await services.getTimesheet("2026-03");
    expect(timesheet.month).toBe("2026-03");
    expect(timesheet.rows).toHaveLength(22);
    expect(timesheet.totals).toMatchObject({
      workedDays: 2,
      absentDays: 2,
      hours: 16.5,
      reportCount: 2,
    });
    expect(
      timesheet.rows.find((row) => row.date === "2026-03-02")?.reportId,
    ).toBe(reportOne.id);
    expect(
      timesheet.rows.find((row) => row.date === "2026-03-03")?.reportId,
    ).toBe(reportTwo.id);

    expect(await services.deleteStageDay("2026-03-04")).toBe(true);
    expect(await services.deleteStageDay("2026-03-04")).toBe(false);
  });

  it("génère la synthèse, les PDF et les exports", async () => {
    await services.saveProfile({
      firstName: "Ada",
      lastName: "Lovelace",
      school: "Université de Paris",
      company: "Analytical Engines",
      supervisor: "Charles Babbage",
      pedagogicalTutor: "Marie Curie",
      targetHours: 490,
    });
    const report = await services.createReport(
      sampleReport({
        reportDate: "2026-03-02",
        startTime: "08:30",
        endTime: "17:00",
        keyUpdate: "Mise en place du générateur PDF",
        tasks: ["Développement", "Tests"],
        technologies: ["TypeScript", "Vitest"],
        difficulties: "Configuration PDF",
        solutions: "Lecture de la documentation",
      }),
    );
    await services.uploadAttachment(report.id, {
      buffer: PNG_1X1,
      originalName: "capture.png",
      mimeType: "image/png",
      size: PNG_1X1.length,
    });
    await services.createReport(
      sampleReport({
        reportDate: "2026-03-09",
        status: "brouillon",
        keyUpdate: "Corrections",
        tasks: ["Développement"],
        technologies: ["TypeScript"],
      }),
    );
    const stageDocument = await services.createStageDocument({
      name: "Convention de stage",
      category: "convention",
      status: "valide",
      dueDate: "2026-03-10",
    });
    await services.uploadStageDocumentFile(stageDocument.id, {
      buffer: Buffer.from("convention"),
      originalName: "convention.txt",
      mimeType: "text/plain",
      size: 10,
    });
    await services.createStageMilestone({
      title: "Premier livrable",
      status: "termine",
      progress: 100,
    });
    await services.upsertStageDay({
      dayDate: "2026-03-04",
      kind: "absence",
    });

    const synthesis = await services.getSynthesisData();
    expect(synthesis).toMatchObject({
      reportCount: 2,
      weeksCount: 2,
      totalHours: 8.5,
    });
    expect(synthesis.tasks).toEqual([
      { value: "Développement", count: 2 },
      { value: "Tests", count: 1 },
    ]);
    expect(synthesis.technologies[0]).toEqual({
      value: "TypeScript",
      count: 2,
    });
    expect(synthesis.documents).toMatchObject({
      total: 1,
      valide: 1,
    });
    expect(synthesis.milestones).toMatchObject({
      total: 1,
      termines: 1,
    });

    const periodSynthesis = await services.getSynthesisData(
      "2026-03-01",
      "2026-03-05",
    );
    expect(periodSynthesis.reportCount).toBe(1);
    expect(periodSynthesis.totalHours).toBe(8.5);

    const dailyPdf = await services.generateDailyPdfBuffer(report.id);
    expect(dailyPdf?.buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(
      await services.generateDailyPdfBuffer(
        "99999999-9999-4999-8999-999999999999",
      ),
    ).toBeNull();

    const timesheetPdf = await services.generateTimesheetPdfBuffer("2026-03");
    expect(timesheetPdf.buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(timesheetPdf.timesheet.totals.absentDays).toBe(1);

    const synthesisPdf = await services.generateSynthesisPdfBuffer();
    expect(synthesisPdf.buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(synthesisPdf.data.reportCount).toBe(2);

    const markdown = await services.exportReportsMarkdown();
    expect(markdown).toContain("# Journal de stage — Ada Lovelace");
    expect(markdown).toContain("Mise en place du générateur PDF");
    expect(markdown).toContain("**Établissement :** Université de Paris");
    const draftMarkdown = await services.exportReportsMarkdown({
      status: "brouillon",
    });
    expect(draftMarkdown).toContain("Corrections");
    expect(draftMarkdown).not.toContain("Mise en place du générateur PDF");

    const csv = await services.exportReportsCsv();
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("2026-03-02;08:30;17:00;8 h 30;Terminé");
    expect(csv).toContain("2026-03-09");
    const csvFrom = await services.exportReportsCsv({
      from: "2026-03-05",
      to: "2026-03-31",
    });
    expect(csvFrom).not.toContain("2026-03-02");

    const archive = await services.generateZipExport();
    const entries = readZip(archive);
    const paths = [...entries.keys()];
    expect(paths).toEqual(
      expect.arrayContaining([
        "sauvegarde-rapMake.json",
        "journal-de-stage.md",
        "rapports.csv",
        "dossier-de-stage.json",
        "rapports/2026-03-02/rapport-journalier.pdf",
        "rapports/2026-03-02/pieces-jointes/01-capture.png",
        "rapports/2026-03-09/rapport-journalier.pdf",
        "releves/releve-2026-03.pdf",
        "bilan-de-stage.pdf",
      ]),
    );
    expect(
      entries
        .get("rapports/2026-03-02/pieces-jointes/01-capture.png")
        ?.equals(PNG_1X1),
    ).toBe(true);
    expect(
      entries
        .get("rapports/2026-03-02/rapport-journalier.pdf")
        ?.subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");
    expect(
      entries.get("releves/releve-2026-03.pdf")?.subarray(0, 5).toString(),
    ).toBe("%PDF-");
    expect(entries.get("bilan-de-stage.pdf")?.subarray(0, 5).toString()).toBe(
      "%PDF-",
    );

    const backupJson = JSON.parse(
      entries.get("sauvegarde-rapMake.json")?.toString() ?? "{}",
    ) as {
      formatVersion?: number;
      stageDocuments?: unknown[];
      projects?: unknown[];
      signature?: { contentBase64?: string } | null;
      supervisorSignature?: { contentBase64?: string } | null;
    };
    expect(backupJson.formatVersion).toBe(5);
    expect(backupJson.stageDocuments).toHaveLength(1);
    expect(backupJson.projects).toEqual([]);
    expect(backupJson.signature).toBeNull();
    expect(backupJson.supervisorSignature).toBeNull();

    const dossierJson = JSON.parse(
      entries.get("dossier-de-stage.json")?.toString() ?? "{}",
    ) as {
      documents?: { name: string; hasFile: boolean }[];
      milestones?: unknown[];
      days?: unknown[];
    };
    expect(dossierJson.documents?.[0]).toMatchObject({
      name: "Convention de stage",
      hasFile: true,
    });
    expect(dossierJson.milestones).toHaveLength(1);
    expect(dossierJson.days).toHaveLength(1);

    const markdownEntry = entries.get("journal-de-stage.md")?.toString();
    expect(markdownEntry).toContain("# Journal de stage — Ada Lovelace");
    const csvEntry = entries.get("rapports.csv")?.toString();
    expect(csvEntry?.startsWith("\uFEFF")).toBe(true);

    const filteredArchive = await services.generateZipExport({
      from: "2026-03-05",
      to: "2026-03-31",
    });
    const filteredEntries = readZip(filteredArchive);
    expect(
      filteredEntries.has("rapports/2026-03-09/rapport-journalier.pdf"),
    ).toBe(true);
    expect(
      filteredEntries.has("rapports/2026-03-02/rapport-journalier.pdf"),
    ).toBe(false);
  });
});
