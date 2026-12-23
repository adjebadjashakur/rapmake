// @vitest-environment node
import { describe, expect, it } from "vitest";
import { mockEvent } from "h3";

import {
  parseBody,
  parseQuery,
  parseValue,
  readFormDataLimited,
} from "./utils/request";
import {
  backupRestoreSchema,
  dateOnlySchema,
  logoKindSchema,
  monthSchema,
  periodQuerySchema,
  profileSchema,
  projectCreateSchema,
  projectUpdateSchema,
  reportByDateQuerySchema,
  reportConfigSchema,
  reportCreateSchema,
  reportTemplateSchema,
  reportsQuerySchema,
  reportUpdateSchema,
  stageDaySchema,
  stageDaysQuerySchema,
  stageDocumentCreateSchema,
  stageDocumentUpdateSchema,
  stageMilestoneCreateSchema,
  stageMilestoneUpdateSchema,
  timesheetQuerySchema,
  uuidSchema,
  weeklyPdfQuerySchema,
} from "./validation";

describe("validation des dates et identifiants", () => {
  it("accepte une date ISO valide et refuse une date inexistante", () => {
    expect(dateOnlySchema.parse("2024-02-29")).toBe("2024-02-29");
    expect(dateOnlySchema.safeParse("2026-02-30").success).toBe(false);
    expect(dateOnlySchema.safeParse("12/05/2026").success).toBe(false);
  });

  it("valide les UUID", () => {
    expect(uuidSchema.parse("3f2b8d4e-9c1a-4e7b-8d2f-1234567890ab")).toBe(
      "3f2b8d4e-9c1a-4e7b-8d2f-1234567890ab",
    );
    expect(uuidSchema.safeParse("pas-un-uuid").success).toBe(false);
  });
});

describe("schémas de rapports", () => {
  it("applique les valeurs par défaut et nettoie les chaînes", () => {
    const report = reportCreateSchema.parse({
      reportDate: " 2026-03-02 ",
      keyUpdate: "  Avancement API  ",
      tasks: [" Développement "],
    });
    expect(report.reportDate).toBe("2026-03-02");
    expect(report.keyUpdate).toBe("Avancement API");
    expect(report.tasks).toEqual(["Développement"]);
    expect(report.technologies).toEqual([]);
    expect(report.status).toBe("brouillon");
    expect(report.needsHelp).toBe(false);
  });

  it("refuse un statut inconnu et des heures invalides", () => {
    expect(
      reportCreateSchema.safeParse({
        reportDate: "2026-03-02",
        status: "publie",
      }).success,
    ).toBe(false);
    expect(
      reportCreateSchema.safeParse({
        reportDate: "2026-03-02",
        startTime: "25:00",
      }).success,
    ).toBe(false);
  });

  it("renvoie des messages d'erreur en français pour les champs obligatoires", () => {
    const missingDate = reportCreateSchema.safeParse({});
    expect(missingDate.success).toBe(false);
    expect(missingDate.error?.issues[0]?.message).toMatch(/Date obligatoire/);

    const badTemplate = reportTemplateSchema.safeParse({});
    expect(badTemplate.success).toBe(false);
    expect(badTemplate.error?.issues[0]?.message).toMatch(
      /nom du modèle est obligatoire/,
    );
  });

  it("accepte une mise à jour partielle", () => {
    const update = reportUpdateSchema.parse({ status: "termine" });
    expect(update).toEqual({ status: "termine" });
  });

  it("valide les filtres de la liste", () => {
    expect(
      reportsQuerySchema.parse({ from: "2026-01-01", to: "2026-01-31" }),
    ).toMatchObject({ from: "2026-01-01", to: "2026-01-31" });
    const invalid = reportsQuerySchema.safeParse({
      from: "2026-02-01",
      to: "2026-01-01",
    });
    expect(invalid.success).toBe(false);
  });

  it("valide les modèles de rapports", () => {
    expect(
      reportTemplateSchema.parse({
        name: "  Développement web ",
        tasks: ["Intégration"],
      }),
    ).toEqual({
      name: "Développement web",
      tasks: ["Intégration"],
      technologies: [],
    });
    expect(reportTemplateSchema.safeParse({ name: "  " }).success).toBe(false);
  });
});

describe("projets, chapitres dynamiques et signature", () => {
  const projectId = "3f2b8d4e-9c1a-4e7b-8d2f-1234567890ab";

  it("normalise les projets et valide leurs champs", () => {
    const project = projectCreateSchema.parse({
      name: "  Projet Alpha  ",
      code: "  ALPHA ",
      description: "  Refonte du portail  ",
      color: "#AABBCC",
    });
    expect(project).toEqual({
      name: "Projet Alpha",
      code: "ALPHA",
      description: "Refonte du portail",
      color: "#aabbcc",
      archived: false,
    });
    expect(projectCreateSchema.parse({ name: "Projet Beta" })).toMatchObject({
      name: "Projet Beta",
      color: "#2563eb",
      archived: false,
    });
    expect(projectCreateSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(
      projectCreateSchema.safeParse({ name: "Projet", color: "bleu" }).success,
    ).toBe(false);
    expect(projectUpdateSchema.parse({ archived: true, code: "" })).toEqual({
      archived: true,
      code: null,
    });
    expect(projectUpdateSchema.safeParse({ archived: "oui" }).success).toBe(
      false,
    );
  });

  it("valide la configuration des chapitres et complète les chapitres manquants", () => {
    const config = reportConfigSchema.parse({
      chapters: [
        {
          id: "keyUpdate",
          label: "  Mise à jour  ",
          type: "text",
          enabled: false,
        },
        { id: "needsHelp", label: "Aide ?", type: "boolean" },
        { id: "custom_stack", label: "Stack", type: "list" },
        { id: "summary", label: "Résumé", type: "textarea" },
      ],
    });
    expect(config.chapters[0]).toEqual({
      id: "keyUpdate",
      label: "Mise à jour",
      type: "text",
      enabled: false,
    });
    expect(config.chapters).toHaveLength(11);
    expect(config.chapters.map((chapter) => chapter.id)).toEqual(
      expect.arrayContaining([
        "needsHelp",
        "custom_stack",
        "summary",
        "comments",
        "helpDetails",
      ]),
    );
    expect(
      config.chapters.find((chapter) => chapter.id === "custom_stack"),
    ).toMatchObject({ label: "Stack", type: "list", enabled: true });
    expect(
      config.chapters.find((chapter) => chapter.id === "needsHelp"),
    ).toMatchObject({ label: "Aide ?", type: "boolean", enabled: true });

    expect(reportConfigSchema.safeParse({ chapters: [] }).success).toBe(false);
    expect(
      reportConfigSchema.safeParse({
        chapters: [{ id: "custom_oui", label: "Oui", type: "boolean" }],
      }).success,
    ).toBe(false);
    expect(
      reportConfigSchema.safeParse({
        chapters: [{ id: "summary", label: "Résumé", type: "boolean" }],
      }).success,
    ).toBe(false);
    expect(
      reportConfigSchema.safeParse({
        chapters: [{ id: "custom_bad!", label: "Invalide", type: "text" }],
      }).success,
    ).toBe(false);
    expect(
      reportConfigSchema.safeParse({
        chapters: [{ id: "summary", label: "   ", type: "text" }],
      }).success,
    ).toBe(false);
    expect(
      reportConfigSchema.safeParse({
        chapters: [{ id: "summary", label: "x".repeat(81), type: "text" }],
      }).success,
    ).toBe(false);
    expect(
      reportConfigSchema.safeParse({
        chapters: [
          { id: "summary", label: "Premier", type: "text" },
          { id: "summary", label: "Second", type: "text" },
        ],
      }).success,
    ).toBe(false);
    expect(
      reportConfigSchema.safeParse({
        chapters: Array.from({ length: 41 }, (_, index) => ({
          id: `custom_c${index}`,
          label: `Chapitre ${index}`,
          type: "text",
        })),
      }).success,
    ).toBe(false);
  });

  it("valide les champs personnalisés, le projet et la signature d'un rapport", () => {
    const report = reportCreateSchema.parse({
      reportDate: "2026-03-02",
      projectId: "",
      customFields: {
        custom_note: "  Texte libre  ",
        custom_list: [" A ", " B "],
      },
      includeSignature: true,
      signerName: "  Ada Lovelace  ",
      signerRole: "  Ingénieure  ",
      signatureDate: "2026-03-05",
      includeSupervisorSignature: true,
      supervisorSignerName: "  Charles Babbage  ",
      supervisorSignerRole: "  Directeur technique  ",
      supervisorSignatureDate: "2026-03-06",
    });
    expect(report.projectId).toBeNull();
    expect(report.customFields).toEqual({
      custom_note: "Texte libre",
      custom_list: ["A", "B"],
    });
    expect(report.includeSignature).toBe(true);
    expect(report.signerName).toBe("Ada Lovelace");
    expect(report.signerRole).toBe("Ingénieure");
    expect(report.signatureDate).toBe("2026-03-05");
    expect(report.includeSupervisorSignature).toBe(true);
    expect(report.supervisorSignerName).toBe("Charles Babbage");
    expect(report.supervisorSignerRole).toBe("Directeur technique");
    expect(report.supervisorSignatureDate).toBe("2026-03-06");

    const defaults = reportCreateSchema.parse({ reportDate: "2026-03-02" });
    expect(defaults).toMatchObject({
      includeSignature: false,
      includeSupervisorSignature: false,
      customFields: {},
    });

    expect(
      reportCreateSchema.safeParse({
        reportDate: "2026-03-02",
        projectId: "pas-un-uuid",
      }).success,
    ).toBe(false);
    expect(
      reportCreateSchema.safeParse({
        reportDate: "2026-03-02",
        customFields: { mauvais_champ: "x" },
      }).success,
    ).toBe(false);
    expect(
      reportCreateSchema.safeParse({
        reportDate: "2026-03-02",
        customFields: { custom_oui: true },
      }).success,
    ).toBe(false);
    expect(
      reportCreateSchema.safeParse({
        reportDate: "2026-03-02",
        signatureDate: "05/03/2026",
      }).success,
    ).toBe(false);
    expect(
      reportCreateSchema.safeParse({
        reportDate: "2026-03-02",
        supervisorSignatureDate: "06/03/2026",
      }).success,
    ).toBe(false);

    expect(reportsQuerySchema.parse({ projectId })).toEqual({ projectId });
    expect(
      reportsQuerySchema.safeParse({ projectId: "pas-un-uuid" }).success,
    ).toBe(false);
    expect(reportByDateQuerySchema.parse({ projectId })).toEqual({
      projectId,
    });
    expect(
      weeklyPdfQuerySchema.parse({
        from: "2026-03-02",
        to: "2026-03-06",
        weekNo: "10",
        projectId,
      }),
    ).toEqual({
      from: "2026-03-02",
      to: "2026-03-06",
      weekNo: 10,
      projectId,
    });
  });

  it("accepte la signature, les chapitres et les champs partiels du profil", () => {
    const profile = profileSchema.parse({
      signatureName: "  Ada Lovelace ",
      signatureRole: "  Ingénieure ",
      supervisorSignatureName: "  Charles Babbage ",
      supervisorSignatureRole: "  Directeur technique ",
      reportConfig: {
        chapters: [
          { id: "summary", label: "Synthèse", type: "textarea", enabled: true },
        ],
      },
    });
    expect(profile.signatureName).toBe("Ada Lovelace");
    expect(profile.signatureRole).toBe("Ingénieure");
    expect(profile.supervisorSignatureName).toBe("Charles Babbage");
    expect(profile.supervisorSignatureRole).toBe("Directeur technique");
    expect(profile.reportConfig?.chapters).toHaveLength(10);
    expect(
      profile.reportConfig?.chapters.find(
        (chapter) => chapter.id === "summary",
      ),
    ).toMatchObject({ label: "Synthèse", enabled: true });
    expect(profileSchema.parse({}).firstName).toBeUndefined();
    expect(
      profileSchema.safeParse({
        reportConfig: { chapters: [] },
      }).success,
    ).toBe(false);
  });
});

describe("profil et sauvegarde", () => {
  it("normalise les champs vides du profil en null", () => {
    const profile = profileSchema.parse({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "",
      phone: "   ",
      startDate: "",
    });
    expect(profile.email).toBeNull();
    expect(profile.phone).toBeNull();
    expect(profile.startDate).toBeNull();
  });

  it("refuse un email invalide et une période incohérente", () => {
    expect(profileSchema.safeParse({ email: "pas-un-email" }).success).toBe(
      false,
    );
    expect(
      profileSchema.safeParse({
        startDate: "2026-06-01",
        endDate: "2026-05-01",
      }).success,
    ).toBe(false);
  });

  it("valide les champs étendus du profil", () => {
    const profile = profileSchema.parse({
      school: "  Université de Paris ",
      diploma: "Master informatique",
      pedagogicalTutor: "Marie Curie",
      weeklyHours: 35,
      targetHours: "",
      remotePolicy: "Télétravail 1 jour par semaine",
      startDate: "2026-03-02",
      endDate: "2026-06-30",
    });
    expect(profile.school).toBe("Université de Paris");
    expect(profile.weeklyHours).toBe(35);
    expect(profile.targetHours).toBeNull();
    expect(profile.remotePolicy).toBe("Télétravail 1 jour par semaine");

    const invalidHours = profileSchema.safeParse({ weeklyHours: 81 });
    expect(invalidHours.success).toBe(false);
    expect(invalidHours.error?.issues[0]?.message).toMatch(/80 h maximum/);
    expect(profileSchema.safeParse({ targetHours: 0 }).success).toBe(false);
    expect(profileSchema.safeParse({ weeklyHours: "35" }).success).toBe(false);
  });

  it("valide les préférences d'apparence PDF", () => {
    const profile = profileSchema.parse({
      pdfSettings: {
        style: "moderne",
        accentColor: "#AABBCC",
        secondaryColor: "#FF8800",
        alignment: "justify",
        layout: "compact",
        fontFamily: "courier",
        coverTone: "dark",
        logoSize: "large",
        watermarkText: "  Brouillon  ",
        footerText: "  Journal de stage  ",
        showCover: false,
        showToc: false,
        showLogos: false,
        showStageInfo: false,
        showConfidentiality: false,
        showVisa: false,
        showFooter: false,
        showPageNumbers: false,
        showContact: false,
      },
    });
    expect(profile.pdfSettings).toEqual({
      style: "moderne",
      accentColor: "#aabbcc",
      secondaryColor: "#ff8800",
      alignment: "justify",
      layout: "compact",
      fontFamily: "courier",
      coverTone: "dark",
      logoSize: "large",
      watermarkText: "Brouillon",
      footerText: "Journal de stage",
      showCover: false,
      showToc: false,
      showLogos: false,
      showStageInfo: false,
      showConfidentiality: false,
      showVisa: false,
      showFooter: false,
      showPageNumbers: false,
      showContact: false,
    });

    const defaults = profileSchema.parse({
      pdfSettings: { style: "minimal" },
    });
    expect(defaults.pdfSettings).toEqual({
      style: "minimal",
      accentColor: "#334155",
      secondaryColor: "#64748b",
      alignment: "left",
      layout: "standard",
      fontFamily: "helvetica",
      coverTone: "auto",
      logoSize: "medium",
      watermarkText: "",
      footerText: "",
      showCover: true,
      showToc: true,
      showLogos: true,
      showStageInfo: true,
      showConfidentiality: true,
      showVisa: true,
      showFooter: true,
      showPageNumbers: true,
      showContact: true,
    });
    expect(profileSchema.parse({ pdfSettings: null }).pdfSettings).toBeNull();

    const ifnti = profileSchema.parse({
      pdfSettings: { style: "ifnti" },
    });
    expect(ifnti.pdfSettings).toMatchObject({
      style: "ifnti",
      accentColor: "#1870d8",
      secondaryColor: "#e04018",
      fontFamily: "helvetica",
    });

    const invalidColor = profileSchema.safeParse({
      pdfSettings: { accentColor: "bleu" },
    });
    expect(invalidColor.success).toBe(false);
    expect(invalidColor.error?.issues[0]?.message).toMatch(
      /Couleur d'accent invalide/,
    );
    const invalidSecondary = profileSchema.safeParse({
      pdfSettings: { secondaryColor: "orange" },
    });
    expect(invalidSecondary.success).toBe(false);
    expect(invalidSecondary.error?.issues[0]?.message).toMatch(
      /Couleur secondaire invalide/,
    );
    expect(
      profileSchema.safeParse({ pdfSettings: { style: "flashy" } }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ pdfSettings: { alignment: "right" } }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ pdfSettings: { layout: "large" } }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ pdfSettings: { fontFamily: "comic" } }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ pdfSettings: { coverTone: "neon" } }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ pdfSettings: { logoSize: "geant" } }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({
        pdfSettings: { watermarkText: "x".repeat(41) },
      }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({
        pdfSettings: { footerText: "x".repeat(91) },
      }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ pdfSettings: { showPageNumbers: "oui" } })
        .success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ pdfSettings: { showCover: "oui" } }).success,
    ).toBe(false);
  });

  it("valide une sauvegarde rapMake", () => {
    const backup = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 2,
      profile: { firstName: "Ada" },
      reports: [{ reportDate: "2026-03-02" }],
    });
    expect(backup.reports).toHaveLength(1);
    expect(backup.templates).toEqual([]);
    expect(backup.stageDocuments).toEqual([]);
    expect(backup.stageMilestones).toEqual([]);
    expect(backup.stageDays).toEqual([]);
    expect(
      backupRestoreSchema.safeParse({
        application: "autre",
        formatVersion: 1,
      }).success,
    ).toBe(false);
    expect(
      backupRestoreSchema.safeParse({
        application: "rapMake",
        formatVersion: 99,
      }).success,
    ).toBe(false);
  });

  it("valide une sauvegarde v3 avec logos et dossier de stage", () => {
    const backup = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 3,
      profile: {
        firstName: "Ada",
        school: "Université de Paris",
        pdfSettings: { style: "academique", accentColor: "#7F1D1D" },
      },
      logos: {
        company: {
          fileName: "logo.png",
          fileType: "image/png",
          contentBase64: "AAAA",
        },
        school: null,
      },
      stageDocuments: [
        {
          name: "Convention",
          category: "convention",
          status: "valide",
          dueDate: "2026-03-10",
        },
      ],
      stageMilestones: [
        {
          title: "Premier livrable",
          status: "en_cours",
          progress: 40,
        },
      ],
      stageDays: [{ dayDate: "2026-03-06", kind: "conge" }],
    });
    expect(backup.logos?.company?.fileName).toBe("logo.png");
    expect(backup.profile?.pdfSettings).toMatchObject({
      style: "academique",
      accentColor: "#7f1d1d",
      showCover: true,
    });
    expect(backup.stageDocuments[0]).toMatchObject({
      category: "convention",
      status: "valide",
    });
    expect(backup.stageMilestones[0]).toMatchObject({
      status: "en_cours",
      progress: 40,
    });
    expect(backup.stageDays[0]).toMatchObject({
      dayDate: "2026-03-06",
      kind: "conge",
    });

    expect(
      backupRestoreSchema.safeParse({
        application: "rapMake",
        formatVersion: 3,
        logos: {
          company: { fileName: "", contentBase64: "AAAA" },
        },
      }).success,
    ).toBe(false);
    expect(
      backupRestoreSchema.safeParse({
        application: "rapMake",
        formatVersion: 3,
        stageDays: [{ dayDate: "2026-03-06", kind: "inconnu" }],
      }).success,
    ).toBe(false);
  });

  it("valide une sauvegarde v5 avec les signatures du stagiaire et du maître de stage", () => {
    const projectId = "3f2b8d4e-9c1a-4e7b-8d2f-1234567890ab";
    const backup = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 5,
      profile: {
        firstName: "Ada",
        signatureName: "Ada Lovelace",
        supervisorSignatureName: "Charles Babbage",
        supervisorSignatureRole: "Directeur technique",
        reportConfig: {
          chapters: [{ id: "custom_stack", label: "Stack", type: "list" }],
        },
      },
      signature: {
        fileName: "signature.png",
        fileType: "image/png",
        contentBase64: "AAAA",
      },
      supervisorSignature: {
        fileName: "signature-maitre.png",
        fileType: "image/png",
        contentBase64: "BBBB",
      },
      projects: [
        {
          id: projectId,
          name: " Projet Alpha ",
          code: "ALPHA",
          color: "#AABBCC",
        },
      ],
      reports: [
        {
          reportDate: "2026-03-02",
          projectId,
          customFields: { custom_stack: ["React", "PostgreSQL"] },
          includeSignature: true,
          signerName: "Ada Lovelace",
          signerRole: "Ingénieure",
          signatureDate: "2026-03-05",
          includeSupervisorSignature: true,
          supervisorSignerName: "Charles Babbage",
          supervisorSignerRole: "Directeur technique",
          supervisorSignatureDate: "2026-03-06",
        },
      ],
    });
    expect(backup.projects[0]).toMatchObject({
      id: projectId,
      name: "Projet Alpha",
      code: "ALPHA",
      color: "#aabbcc",
      archived: false,
    });
    expect(backup.signature?.fileName).toBe("signature.png");
    expect(backup.supervisorSignature?.fileName).toBe("signature-maitre.png");
    expect(backup.profile?.supervisorSignatureName).toBe("Charles Babbage");
    expect(backup.reports[0]).toMatchObject({
      projectId,
      customFields: { custom_stack: ["React", "PostgreSQL"] },
      includeSignature: true,
      signerName: "Ada Lovelace",
      signerRole: "Ingénieure",
      signatureDate: "2026-03-05",
      includeSupervisorSignature: true,
      supervisorSignerName: "Charles Babbage",
      supervisorSignerRole: "Directeur technique",
      supervisorSignatureDate: "2026-03-06",
    });
    expect(backup.profile?.reportConfig?.chapters).toHaveLength(11);

    // Une sauvegarde v4 reste acceptée et prend les valeurs par défaut.
    const legacy = backupRestoreSchema.parse({
      application: "rapMake",
      formatVersion: 4,
      reports: [{ reportDate: "2026-03-02" }],
    });
    expect(legacy.supervisorSignature).toBeUndefined();
    expect(legacy.reports[0]).toMatchObject({
      includeSupervisorSignature: false,
    });
    expect(legacy.reports[0]?.supervisorSignerName).toBeUndefined();
    expect(legacy.reports[0]?.supervisorSignerRole).toBeUndefined();
    expect(legacy.reports[0]?.supervisorSignatureDate).toBeUndefined();

    expect(
      backupRestoreSchema.safeParse({
        application: "rapMake",
        formatVersion: 6,
      }).success,
    ).toBe(false);
    expect(
      backupRestoreSchema.safeParse({
        application: "rapMake",
        formatVersion: 4,
        projects: [{ name: "  ", color: "#000000" }],
      }).success,
    ).toBe(false);
    expect(
      backupRestoreSchema.safeParse({
        application: "rapMake",
        formatVersion: 4,
        reports: [{ reportDate: "2026-03-02", projectId: "invalide" }],
      }).success,
    ).toBe(false);
  });
});

describe("dossier de stage", () => {
  it("valide les types de logo et les documents", () => {
    expect(logoKindSchema.parse("company")).toBe("company");
    expect(logoKindSchema.safeParse("autre").success).toBe(false);

    const document = stageDocumentCreateSchema.parse({
      name: "  Convention de stage ",
    });
    expect(document).toEqual({
      name: "Convention de stage",
      category: "autre",
      status: "a_faire",
    });

    expect(stageDocumentCreateSchema.safeParse({ name: "   " }).success).toBe(
      false,
    );
    expect(
      stageDocumentCreateSchema.safeParse({
        name: "Convention",
        category: "inconnue",
      }).success,
    ).toBe(false);
    expect(
      stageDocumentUpdateSchema.parse({ status: "valide", dueDate: "" }),
    ).toMatchObject({ status: "valide", dueDate: null });
  });

  it("valide les jalons et leur progression", () => {
    const milestone = stageMilestoneCreateSchema.parse({
      title: "  Livraison du module ",
    });
    expect(milestone).toEqual({
      title: "Livraison du module",
      status: "a_faire",
      progress: 0,
    });
    expect(
      stageMilestoneCreateSchema.safeParse({ title: "Jalon", progress: 120 })
        .success,
    ).toBe(false);
    expect(
      stageMilestoneCreateSchema.safeParse({ title: "Jalon", progress: 4.5 })
        .success,
    ).toBe(false);
    expect(
      stageMilestoneUpdateSchema.safeParse({ status: "inconnu" }).success,
    ).toBe(false);
  });

  it("valide les journées et requêtes associées", () => {
    expect(
      stageDaySchema.parse({
        dayDate: "2026-03-04",
        kind: "teletravail",
        note: "  Domicile ",
      }),
    ).toEqual({
      dayDate: "2026-03-04",
      kind: "teletravail",
      note: "Domicile",
    });
    expect(
      stageDaySchema.safeParse({ dayDate: "2026-03-04", kind: "absent" })
        .success,
    ).toBe(false);

    expect(stageDaysQuerySchema.parse({ from: "2026-03-01" })).toEqual({
      from: "2026-03-01",
    });
    expect(
      stageDaysQuerySchema.safeParse({
        from: "2026-03-10",
        to: "2026-03-01",
      }).success,
    ).toBe(false);

    expect(periodQuerySchema.parse({})).toEqual({});
    expect(monthSchema.parse(" 2026-03 ")).toBe("2026-03");
    expect(monthSchema.safeParse("2026-13").success).toBe(false);
    expect(monthSchema.safeParse("2026-3").success).toBe(false);
    expect(timesheetQuerySchema.parse({ month: "2026-03" })).toEqual({
      month: "2026-03",
    });
    expect(timesheetQuerySchema.safeParse({}).success).toBe(false);
  });
});

describe("helpers de requête HTTP", () => {
  it("convertit une erreur de validation en HTTP 400 lisible", async () => {
    const event = mockEvent("http://localhost/api/reports", {
      method: "POST",
      body: JSON.stringify({ reportDate: "date-invalide" }),
      headers: { "content-type": "application/json" },
    });
    await expect(parseBody(event, reportCreateSchema)).rejects.toMatchObject({
      status: 400,
    });
  });

  it("ignore les filtres vides et valide les autres", () => {
    const event = mockEvent(
      "http://localhost/api/reports?from=&to=2026-03-31&status=",
    );
    expect(parseQuery(event, reportsQuerySchema)).toEqual({
      to: "2026-03-31",
    });
  });

  it("rejette une valeur invalide avec un message personnalisé", () => {
    expect(() => parseValue(uuidSchema, "abc", "Rapport invalide")).toThrow(
      /Rapport invalide/,
    );
  });

  it("rejette un JSON mal formé avec HTTP 400", async () => {
    const event = mockEvent("http://localhost/api/reports", {
      method: "POST",
      body: "{invalide",
      headers: { "content-type": "application/json" },
    });
    await expect(parseBody(event, reportCreateSchema)).rejects.toMatchObject({
      status: 400,
    });
  });

  it("refuse un corps JSON au-delà de la limite (HTTP 413)", async () => {
    const event = mockEvent("http://localhost/api/backup/restore", {
      method: "POST",
      body: JSON.stringify({ content: "x".repeat(200) }),
      headers: { "content-type": "application/json" },
    });
    await expect(
      parseBody(event, backupRestoreSchema, {
        maxBytes: 50,
        tooLargeMessage: "Sauvegarde trop volumineuse",
      }),
    ).rejects.toMatchObject({
      status: 413,
      message: "Sauvegarde trop volumineuse",
    });
  });

  it("lit un formulaire multipart dans la limite de taille", async () => {
    const form = new FormData();
    form.append(
      "file",
      new File(["contenu"], "note.txt", { type: "text/plain" }),
    );
    const event = mockEvent("http://localhost/api/upload", {
      method: "POST",
      body: form,
    });
    const parsed = await readFormDataLimited(event, 1024);
    const file = parsed.get("file");
    expect(file).toBeInstanceOf(File);
    expect((file as File).name).toBe("note.txt");
    expect(await (file as File).text()).toBe("contenu");
  });

  it("refuse un formulaire trop volumineux (413) ou non multipart (400)", async () => {
    const form = new FormData();
    form.append("file", new File(["0123456789"], "note.txt"));
    const tooBig = mockEvent("http://localhost/api/upload", {
      method: "POST",
      body: form,
    });
    await expect(readFormDataLimited(tooBig, 16)).rejects.toMatchObject({
      status: 413,
    });

    const wrongType = mockEvent("http://localhost/api/upload", {
      method: "POST",
      body: "{}",
      headers: { "content-type": "application/json" },
    });
    await expect(readFormDataLimited(wrongType, 1024)).rejects.toMatchObject({
      status: 400,
    });
  });
});
