// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { Profile, Project, Report } from "../db/schema";
import type { ReportConfig } from "./reportConfig";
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

const archivedProject = {
  ...project,
  id: "66666666-6666-4666-8666-666666666666",
  name: "Projet archivé",
  archived: true,
} satisfies Project;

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
    expect(markdown).toContain("### Besoin d'aide ou de support ?\n\nOui");
    expect(markdown).toContain(
      "### Détails du besoin d'aide\n\nBlocage sur la CI",
    );
    expect(markdown).toContain("**Statut :** Brouillon");
    expect(markdown.endsWith("\n")).toBe(true);
  });

  it("gère un profil absent", () => {
    const markdown = buildReportsMarkdown([], null);
    expect(markdown).toContain("# Journal de stage\n");
    expect(markdown).toContain("**0 rapport**");
  });

  it("applique les projets, chapitres personnalisés et la signature électronique", () => {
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
        {
          id: "custom_masque",
          label: "Chapitre masqué",
          type: "text",
          enabled: false,
        },
      ],
    };
    const markdown = buildReportsMarkdown(
      [
        makeReport({
          projectId: project.id,
          keyUpdate: "Texte masqué par la configuration",
          summary: "Résumé affiché",
          customFields: {
            custom_indicateur: "8,5 h productives",
            custom_stack: ["React", "PostgreSQL"],
            custom_masque: "Ne doit pas apparaître",
          },
          includeSignature: true,
          signerName: "Ada Lovelace",
          signerRole: "Ingénieure logiciel",
          signatureDate: "2026-03-05",
          includeSupervisorSignature: true,
          supervisorSignerName: "Charles Babbage",
          supervisorSignerRole: "Directeur technique",
          supervisorSignatureDate: "2026-03-06",
        }),
      ],
      { ...profile, reportConfig: config },
      [project, archivedProject],
    );

    expect(markdown).toContain("**Projets suivis :** Projet Alpha");
    expect(markdown).not.toContain(
      "**Projets suivis :** Projet Alpha, Projet archivé",
    );
    expect(markdown).toContain("## lundi 2 mars 2026 — Projet Alpha");
    expect(markdown).toContain("- **Projet :** Projet Alpha");
    expect(markdown).toContain("### Résumé personnalisé\n\nRésumé affiché");
    expect(markdown).not.toContain("### Résumé du travail");
    expect(markdown).not.toContain("Texte masqué par la configuration");
    expect(markdown).toContain("### Indicateur clé\n\n8,5 h productives");
    expect(markdown).toContain(
      "### Stack complémentaire\n\n- React\n- PostgreSQL",
    );
    expect(markdown).not.toContain("Chapitre masqué");
    expect(markdown).toContain("### Signature électronique — Stagiaire");
    expect(markdown).toContain("- **Signataire :** Ada Lovelace");
    expect(markdown).toContain("- **Fonction :** Ingénieure logiciel");
    expect(markdown).toContain("- **Date :** jeudi 5 mars 2026");
    expect(markdown).toContain("### Signature électronique — Maître de stage");
    expect(markdown).toContain("- **Signataire :** Charles Babbage");
    expect(markdown).toContain("- **Fonction :** Directeur technique");
    expect(markdown).toContain("- **Date :** vendredi 6 mars 2026");
  });

  it("utilise les informations de signature du profil par défaut", () => {
    const markdown = buildReportsMarkdown(
      [
        makeReport({
          includeSignature: true,
          signerName: null,
          signerRole: null,
          signatureDate: null,
          includeSupervisorSignature: true,
          supervisorSignerName: null,
          supervisorSignerRole: null,
          supervisorSignatureDate: null,
        }),
      ],
      {
        ...profile,
        supervisorSignatureName: "Charles Babbage",
        supervisorSignatureRole: "Directeur technique",
      },
    );
    expect(markdown).toContain("### Signature électronique — Stagiaire");
    expect(markdown).toContain("- **Signataire :** Ada Lovelace");
    expect(markdown).toContain("- **Fonction :** Ingénieure");
    expect(markdown).toContain("- **Date :** lundi 2 mars 2026");
    expect(markdown).toContain("### Signature électronique — Maître de stage");
    expect(markdown).toContain("- **Signataire :** Charles Babbage");
    expect(markdown).toContain("- **Fonction :** Directeur technique");
    expect(markdown).toContain("- **Date :** lundi 2 mars 2026");
  });

  it("masque les détails d'aide lorsque le besoin d'aide est désactivé", () => {
    const markdown = buildReportsMarkdown(
      [
        makeReport({
          needsHelp: false,
          helpDetails: "Détail à ne pas afficher",
        }),
      ],
      profile,
    );
    expect(markdown).toContain("### Besoin d'aide ou de support ?\n\nNon");
    expect(markdown).not.toContain("Détail à ne pas afficher");
    expect(markdown).not.toContain("Détails du besoin d'aide");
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
    expect(lines[0]).toContain(
      "Signature stagiaire;Signataire stagiaire;Fonction du signataire stagiaire;Date de signature stagiaire;Signature maître de stage;Signataire maître de stage;Fonction du signataire maître de stage;Date de signature maître de stage",
    );
    expect(lines[1]).toContain("2026-03-02;09:00;12:30;3 h 30;Terminé");
    expect(lines[1]).toContain('"Ligne avec ""guillemets""; et point-virgule"');
    expect(lines[1]).toContain("Tâche A, Tâche B");
    expect(lines[1]).toContain(";Oui;Besoin d'un avis;");
    expect(lines[1]?.endsWith(";Non;;;;Non;;;")).toBe(true);
    expect(lines[2]).toContain("2026-03-03;;;;Archivé");
    expect(csv.endsWith("\r\n")).toBe(true);

    const config: ReportConfig = {
      chapters: [
        {
          id: "custom_indicateur",
          label: "Indicateur clé",
          type: "text",
          enabled: true,
        },
      ],
    };
    const customCsv = buildReportsCsv(
      [
        makeReport({
          projectId: project.id,
          customFields: { custom_indicateur: "42 tickets" },
          includeSignature: true,
          signerName: "Grâce Hopper",
          signerRole: "Amirale",
          signatureDate: "2026-03-04",
          includeSupervisorSignature: true,
          supervisorSignerName: "Charles Babbage",
          supervisorSignerRole: "Directeur technique",
          supervisorSignatureDate: "2026-03-05",
        }),
      ],
      [project],
      config,
      profile,
    );
    const customLines = customCsv.slice(1).split("\r\n");
    expect(customLines[0]).toContain("Projet;Indicateur clé;Signature");
    expect(customLines[1]).toContain("Projet Alpha;42 tickets;Oui");
    expect(customLines[1]).toContain("Grâce Hopper;Amirale");
    expect(customLines[1]).toContain("Oui;Charles Babbage;Directeur technique");
  });
});
