import type { Profile, Project, Report } from "../db/schema";
import {
  resolveReportConfig,
  type ReportChapter,
  type ReportConfig,
} from "./reportConfig";
import { formatHours, reportHours } from "./stage";

function fullName(profile?: Profile | null): string {
  return [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
}

function fmtLong(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function fmtShort(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? dateStr
    : date.toLocaleDateString("fr-FR");
}

const STATUS_LABEL: Record<string, string> = {
  brouillon: "Brouillon",
  termine: "Terminé",
  archive: "Archivé",
};

type ProjectLookup = {
  byId: Map<string, Project>;
  list: Project[];
};

function buildProjectLookup(projects?: Project[] | null): ProjectLookup {
  const list = projects ?? [];
  return {
    list,
    byId: new Map(list.map((project) => [project.id, project])),
  };
}

function reportProjectName(
  report: Report,
  lookup: ProjectLookup,
): string | null {
  if (!report.projectId) return null;
  return lookup.byId.get(report.projectId)?.name?.trim() || null;
}

type ChapterContent = { text?: string; list?: string[]; bool?: boolean };

function builtinChapterContent(
  report: Report,
  chapter: ReportChapter,
): ChapterContent {
  switch (chapter.id) {
    case "keyUpdate":
      return { text: report.keyUpdate ?? "" };
    case "summary":
      return { text: report.summary ?? "" };
    case "tasks":
      return { list: report.tasks ?? [] };
    case "technologies":
      return { list: report.technologies ?? [] };
    case "difficulties":
      return { text: report.difficulties ?? "" };
    case "solutions":
      return { text: report.solutions ?? "" };
    case "tomorrowPlan":
      return { text: report.tomorrowPlan ?? "" };
    case "needsHelp":
      return { bool: report.needsHelp };
    case "helpDetails":
      return { text: report.helpDetails ?? "" };
    case "comments":
      return { text: report.comments ?? "" };
    default:
      return {};
  }
}

function customChapterContent(
  report: Report,
  chapter: ReportChapter,
): ChapterContent {
  const fields = report.customFields;
  const raw =
    fields && typeof fields === "object"
      ? (fields as Record<string, unknown>)[chapter.id]
      : undefined;
  if (Array.isArray(raw)) {
    return {
      list: raw.map((value) => String(value ?? "").trim()).filter(Boolean),
    };
  }
  const text =
    typeof raw === "string"
      ? raw.trim()
      : raw === null || raw === undefined
        ? ""
        : String(raw).trim();
  if (chapter.type === "list" && text) {
    return {
      list: text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    };
  }
  if (chapter.type === "boolean") return { bool: Boolean(raw) };
  return { text };
}

type SignatureKind = "intern" | "supervisor";

function signatureDetails(
  report: Report,
  profile: Profile | null,
  kind: SignatureKind = "intern",
): { name: string; role: string; date: string } {
  if (kind === "supervisor") {
    const name =
      report.supervisorSignerName?.trim() ||
      profile?.supervisorSignatureName?.trim() ||
      profile?.supervisor?.trim() ||
      "Maître de stage";
    const role =
      report.supervisorSignerRole?.trim() ||
      profile?.supervisorSignatureRole?.trim() ||
      "Maître de stage";
    const rawDate = report.supervisorSignatureDate?.trim() || report.reportDate;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? fmtLong(rawDate)
      : rawDate;
    return { name, role, date };
  }
  const name =
    report.signerName?.trim() ||
    profile?.signatureName?.trim() ||
    fullName(profile) ||
    "Stagiaire";
  const role =
    report.signerRole?.trim() ||
    profile?.signatureRole?.trim() ||
    profile?.position?.trim() ||
    "";
  const rawDate = report.signatureDate?.trim() || report.reportDate;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? fmtLong(rawDate) : rawDate;
  return { name, role, date };
}

function signatureLines(
  report: Report,
  profile: Profile | null,
  kind: SignatureKind = "intern",
): string[] {
  const { name, role, date } = signatureDetails(report, profile, kind);
  return [
    `- **Signataire :** ${name}`,
    ...(role ? [`- **Fonction :** ${role}`] : []),
    `- **Date :** ${date}`,
  ];
}

/** Génère le journal complet au format Markdown. */
export function buildReportsMarkdown(
  reports: Report[],
  profile: Profile | null,
  projects?: Project[],
): string {
  const sorted = [...reports].sort((a, b) =>
    a.reportDate.localeCompare(b.reportDate),
  );
  const lookup = buildProjectLookup(projects);
  const config: ReportConfig = resolveReportConfig(profile?.reportConfig);
  const lines: string[] = [];
  const name = fullName(profile);
  lines.push(`# Journal de stage${name ? ` — ${name}` : ""}`);
  lines.push("");
  const meta: [string, string | null | undefined][] = [
    ["Établissement", profile?.school],
    ["Formation / diplôme", profile?.diploma],
    ["Entreprise", profile?.company],
    ["Service", profile?.service],
    ["Poste", profile?.position],
    ["Maître de stage", profile?.supervisor],
    ["Tuteur pédagogique", profile?.pedagogicalTutor],
    [
      "Période",
      profile?.startDate && profile?.endDate
        ? `du ${fmtShort(profile.startDate)} au ${fmtShort(profile.endDate)}`
        : null,
    ],
    [
      "Durée hebdomadaire",
      profile?.weeklyHours ? `${profile.weeklyHours} h` : null,
    ],
    [
      "Objectif d'heures",
      profile?.targetHours ? `${formatHours(profile.targetHours)}` : null,
    ],
    ["Sujet du stage", profile?.subject],
    ["Projet", profile?.project],
    [
      "Projets suivis",
      lookup.list.length
        ? lookup.list
            .filter((project) => !project.archived)
            .map((project) => project.name)
            .join(", ")
        : null,
    ],
  ];
  for (const [label, value] of meta) {
    if (value) lines.push(`- **${label} :** ${value}`);
  }
  lines.push("");
  lines.push(`**${sorted.length} rapport${sorted.length > 1 ? "s" : ""}**`);
  lines.push("");

  const enabledChapterIds = new Set(
    config.chapters
      .filter((chapter) => chapter.enabled)
      .map((chapter) => chapter.id),
  );

  for (const report of sorted) {
    const projectName = reportProjectName(report, lookup);
    lines.push(
      `## ${fmtLong(report.reportDate)}${projectName ? ` — ${projectName}` : ""}`,
    );
    lines.push("");
    const hours = reportHours(report);
    const schedule =
      report.startTime && report.endTime
        ? `${report.startTime} – ${report.endTime} (${formatHours(hours)})`
        : "Non renseigné";
    if (projectName) lines.push(`- **Projet :** ${projectName}`);
    lines.push(`- **Horaires :** ${schedule}`);
    lines.push(
      `- **Statut :** ${STATUS_LABEL[report.status] ?? report.status}`,
    );
    lines.push("");
    const section = (title: string, content?: string | null) => {
      const text = content?.trim();
      if (!text) return;
      lines.push(`### ${title}`);
      lines.push("");
      lines.push(text);
      lines.push("");
    };
    const list = (title: string, values?: string[] | null) => {
      const items = (values ?? []).map((item) => item.trim()).filter(Boolean);
      if (!items.length) return;
      lines.push(`### ${title}`);
      lines.push("");
      for (const item of items) lines.push(`- ${item}`);
      lines.push("");
    };

    for (const chapter of config.chapters) {
      if (!chapter.enabled) continue;
      if (chapter.id.startsWith("custom_")) {
        const content = customChapterContent(report, chapter);
        if (content.list) list(chapter.label, content.list);
        else if (content.bool !== undefined) {
          lines.push(`### ${chapter.label}`);
          lines.push("");
          lines.push(content.bool ? "Oui" : "Non");
          lines.push("");
        } else section(chapter.label, content.text);
        continue;
      }
      if (!enabledChapterIds.has(chapter.id)) continue;
      if (
        chapter.id === "helpDetails" &&
        enabledChapterIds.has("needsHelp") &&
        !report.needsHelp
      ) {
        continue;
      }
      const content = builtinChapterContent(report, chapter);
      if (content.list) list(chapter.label, content.list);
      else if (content.bool !== undefined) {
        section(chapter.label, content.bool ? "Oui" : "Non");
      } else section(chapter.label, content.text);
    }

    if (report.includeSignature) {
      lines.push("### Signature électronique — Stagiaire");
      lines.push("");
      lines.push(...signatureLines(report, profile, "intern"));
      lines.push("");
    }
    if (report.includeSupervisorSignature) {
      lines.push("### Signature électronique — Maître de stage");
      lines.push("");
      lines.push(...signatureLines(report, profile, "supervisor"));
      lines.push("");
    }
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

function csvCell(value: unknown): string {
  const text = Array.isArray(value)
    ? value.filter(Boolean).join(", ")
    : value === null || value === undefined
      ? ""
      : String(value);
  if (/[";\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function customCsvValue(report: Report, chapter: ReportChapter): string {
  const fields = report.customFields;
  const raw =
    fields && typeof fields === "object"
      ? (fields as Record<string, unknown>)[chapter.id]
      : undefined;
  if (Array.isArray(raw)) {
    return raw
      .map((value) => String(value ?? "").trim())
      .filter(Boolean)
      .join(", ");
  }
  if (raw === null || raw === undefined) return "";
  return String(raw);
}

/** Génère l'export CSV (séparateur `;`, BOM UTF-8) des rapports journaliers. */
export function buildReportsCsv(
  reports: Report[],
  projects?: Project[],
  config?: ReportConfig | null,
  profile?: Profile | null,
): string {
  const sorted = [...reports].sort((a, b) =>
    a.reportDate.localeCompare(b.reportDate),
  );
  const lookup = buildProjectLookup(projects);
  const resolvedConfig = resolveReportConfig(config);
  const customChapters = resolvedConfig.chapters.filter(
    (chapter) => chapter.enabled && chapter.id.startsWith("custom_"),
  );
  const headers = [
    "Date",
    "Début",
    "Fin",
    "Heures",
    "Statut",
    "Mise à jour clé",
    "Résumé",
    "Tâches",
    "Technologies",
    "Difficultés",
    "Solutions",
    "Travail prévu",
    "Besoin d'aide",
    "Détails de l'aide",
    "Commentaires",
    "Projet",
    ...customChapters.map((chapter) => chapter.label),
    "Signature stagiaire",
    "Signataire stagiaire",
    "Fonction du signataire stagiaire",
    "Date de signature stagiaire",
    "Signature maître de stage",
    "Signataire maître de stage",
    "Fonction du signataire maître de stage",
    "Date de signature maître de stage",
  ];
  const rows: (string | string[])[][] = sorted.map((report) => {
    const projectName = reportProjectName(report, lookup);
    const signature = report.includeSignature
      ? signatureDetails(report, profile ?? null, "intern")
      : null;
    const supervisorSignature = report.includeSupervisorSignature
      ? signatureDetails(report, profile ?? null, "supervisor")
      : null;
    const row: (string | string[])[] = [
      report.reportDate,
      report.startTime ?? "",
      report.endTime ?? "",
      reportHours(report) > 0 ? formatHours(reportHours(report)) : "",
      STATUS_LABEL[report.status] ?? report.status,
      report.keyUpdate ?? "",
      report.summary ?? "",
      report.tasks ?? [],
      report.technologies ?? [],
      report.difficulties ?? "",
      report.solutions ?? "",
      report.tomorrowPlan ?? "",
      report.needsHelp ? "Oui" : "Non",
      report.helpDetails ?? "",
      report.comments ?? "",
      projectName ?? "",
      ...customChapters.map((chapter) => customCsvValue(report, chapter)),
      report.includeSignature ? "Oui" : "Non",
      signature?.name ?? "",
      signature?.role ?? "",
      signature?.date ?? "",
      report.includeSupervisorSignature ? "Oui" : "Non",
      supervisorSignature?.name ?? "",
      supervisorSignature?.role ?? "",
      supervisorSignature?.date ?? "",
    ];
    return row;
  });
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(";"));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
