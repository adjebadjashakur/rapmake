import type { ReportInput } from "./api";

/** Suggestions proposées dans le formulaire de rapport journalier. */
export const DEFAULT_TASKS = [
  "Analyse du besoin",
  "Développement",
  "Correction de bugs",
  "Tests",
  "Documentation",
  "Réunion",
  "Recherche",
];

export const DEFAULT_TECHS = [
  "React",
  "TypeScript",
  "Laravel",
  "PHP",
  "MySQL",
  "PostgreSQL",
  "Git",
  "GitHub",
  "HTML",
  "CSS",
  "JavaScript",
  "VS Code",
];

/** Rapport vierge pour une journée donnée (`yyyy-MM-dd`). */
export function emptyReport(date: string): ReportInput {
  return {
    reportDate: date,
    startTime: "08:00",
    endTime: "17:00",
    keyUpdate: "",
    summary: "",
    tasks: [],
    technologies: [],
    difficulties: "",
    solutions: "",
    tomorrowPlan: "",
    needsHelp: false,
    helpDetails: "",
    comments: "",
    status: "brouillon",
  };
}
