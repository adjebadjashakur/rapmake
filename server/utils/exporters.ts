import type { Profile, Report } from "../db/schema";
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

/** Génère le journal complet au format Markdown. */
export function buildReportsMarkdown(
  reports: Report[],
  profile: Profile | null,
): string {
  const sorted = [...reports].sort((a, b) =>
    a.reportDate.localeCompare(b.reportDate),
  );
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
  ];
  for (const [label, value] of meta) {
    if (value) lines.push(`- **${label} :** ${value}`);
  }
  lines.push("");
  lines.push(`**${sorted.length} rapport${sorted.length > 1 ? "s" : ""}**`);
  lines.push("");

  for (const report of sorted) {
    lines.push(`## ${fmtLong(report.reportDate)}`);
    lines.push("");
    const hours = reportHours(report);
    const schedule =
      report.startTime && report.endTime
        ? `${report.startTime} – ${report.endTime} (${formatHours(hours)})`
        : "Non renseigné";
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
    section("Mise à jour clé", report.keyUpdate);
    section("Résumé du travail", report.summary);
    list("Tâches réalisées", report.tasks);
    list("Technologies utilisées", report.technologies);
    section("Difficultés rencontrées", report.difficulties);
    section("Solutions et apprentissages", report.solutions);
    section("Travail prévu pour demain", report.tomorrowPlan);
    if (report.needsHelp) {
      lines.push("### Besoin d'aide");
      lines.push("");
      lines.push(report.helpDetails?.trim() || "Oui");
      lines.push("");
    }
    section("Commentaires", report.comments);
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

/** Génère l'export CSV (séparateur `;`, BOM UTF-8) des rapports journaliers. */
export function buildReportsCsv(reports: Report[]): string {
  const sorted = [...reports].sort((a, b) =>
    a.reportDate.localeCompare(b.reportDate),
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
  ];
  const rows = sorted.map((report) => [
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
  ]);
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(";"));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
