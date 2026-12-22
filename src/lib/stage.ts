import type {
  DailyReport,
  StageDocument,
  StageDocumentCategory,
  StageDocumentStatus,
  StageDayKind,
  StageMilestone,
  StageMilestoneStatus,
} from "./api";

export const DOCUMENT_CATEGORIES: {
  value: StageDocumentCategory;
  label: string;
}[] = [
  { value: "convention", label: "Convention de stage" },
  { value: "attestation", label: "Attestation" },
  { value: "livret", label: "Livret d'évaluation" },
  { value: "rapport", label: "Rapport de stage" },
  { value: "evaluation", label: "Évaluation" },
  { value: "checklist", label: "Check-list de fin de stage" },
  { value: "autre", label: "Autre" },
];

export const DOCUMENT_CATEGORY_LABEL: Record<StageDocumentCategory, string> =
  Object.fromEntries(
    DOCUMENT_CATEGORIES.map((item) => [item.value, item.label]),
  ) as Record<StageDocumentCategory, string>;

export const DOCUMENT_STATUSES: {
  value: StageDocumentStatus;
  label: string;
}[] = [
  { value: "a_faire", label: "À faire" },
  { value: "en_cours", label: "En cours" },
  { value: "valide", label: "Validé" },
];

export const DOCUMENT_STATUS_LABEL: Record<StageDocumentStatus, string> = {
  a_faire: "À faire",
  en_cours: "En cours",
  valide: "Validé",
};

export const MILESTONE_STATUSES: {
  value: StageMilestoneStatus;
  label: string;
}[] = [
  { value: "a_faire", label: "À faire" },
  { value: "en_cours", label: "En cours" },
  { value: "termine", label: "Terminé" },
];

export const MILESTONE_STATUS_LABEL: Record<StageMilestoneStatus, string> = {
  a_faire: "À faire",
  en_cours: "En cours",
  termine: "Terminé",
};

export const STAGE_DAY_KINDS: { value: StageDayKind; label: string }[] = [
  { value: "presentiel", label: "Présentiel" },
  { value: "teletravail", label: "Télétravail" },
  { value: "absence", label: "Absence" },
  { value: "conge", label: "Congé" },
  { value: "ferie", label: "Jour férié" },
];

export const STAGE_DAY_KIND_LABEL: Record<StageDayKind, string> = {
  presentiel: "Présentiel",
  teletravail: "Télétravail",
  absence: "Absence",
  conge: "Congé",
  ferie: "Jour férié",
};

/** Check-list type proposée à la création d'un dossier vierge. */
export const DEFAULT_CHECKLIST: {
  name: string;
  category: StageDocumentCategory;
}[] = [
  { name: "Convention de stage signée", category: "convention" },
  { name: "Attestation de stage", category: "attestation" },
  { name: "Livret d'évaluation", category: "livret" },
  { name: "Rapport de stage", category: "rapport" },
  { name: "Évaluation finale", category: "evaluation" },
  {
    name: "Check-list de fin de stage (matériel, accès, badges)",
    category: "checklist",
  },
];

export function parseTimeToMinutes(time?: string | null): number | null {
  if (!time) return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Durée d'une journée de rapport en heures décimales (0 si invalide). */
export function reportHours(report: {
  startTime?: string | null;
  endTime?: string | null;
}): number {
  const start = parseTimeToMinutes(report.startTime);
  const end = parseTimeToMinutes(report.endTime);
  if (start === null || end === null || end <= start) return 0;
  return Math.round(((end - start) / 60) * 100) / 100;
}

export function totalHoursFromReports(
  reports: Pick<DailyReport, "startTime" | "endTime">[],
): number {
  const total = reports.reduce((sum, report) => sum + reportHours(report), 0);
  return Math.round(total * 100) / 100;
}

/** « 7 h », « 7 h 30 », « 0 h ». */
export function formatHours(hours: number): string {
  const totalMinutes = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) return month;
  return date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}

export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function monthBounds(month: string): { first: string; last: string } {
  const [yearStr = "2000", monthStr = "01"] = month.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return {
    first: `${month}-01`,
    last: `${month}-${String(daysInMonth).padStart(2, "0")}`,
  };
}

export function hoursProgress(
  totalHours: number,
  targetHours: number | null | undefined,
): { percent: number; remaining: number | null } {
  if (!targetHours || targetHours <= 0) {
    return { percent: 0, remaining: null };
  }
  const percent = Math.min(100, Math.round((totalHours / targetHours) * 100));
  const remaining = Math.max(
    0,
    Math.round((targetHours - totalHours) * 100) / 100,
  );
  return { percent, remaining };
}

export function documentsSummary(documents: StageDocument[]): {
  total: number;
  valide: number;
  enCours: number;
  aFaire: number;
  percent: number;
} {
  const valide = documents.filter((item) => item.status === "valide").length;
  const enCours = documents.filter((item) => item.status === "en_cours").length;
  const aFaire = documents.filter((item) => item.status === "a_faire").length;
  return {
    total: documents.length,
    valide,
    enCours,
    aFaire,
    percent: documents.length
      ? Math.round((valide / documents.length) * 100)
      : 0,
  };
}

export function milestonesSummary(milestones: StageMilestone[]): {
  total: number;
  termines: number;
  averageProgress: number;
} {
  const total = milestones.length;
  const termines = milestones.filter(
    (item) => item.status === "termine",
  ).length;
  const averageProgress = total
    ? Math.round(
        milestones.reduce((sum, item) => sum + item.progress, 0) / total,
      )
    : 0;
  return { total, termines, averageProgress };
}

/** Compte les échéances dépassées (documents non validés, jalons non terminés). */
export function countOverdue(
  documents: StageDocument[],
  milestones: StageMilestone[],
  today: string,
): number {
  const overdueDocs = documents.filter(
    (item) => item.status !== "valide" && item.dueDate && item.dueDate < today,
  ).length;
  const overdueMilestones = milestones.filter(
    (item) => item.status !== "termine" && item.dueDate && item.dueDate < today,
  ).length;
  return overdueDocs + overdueMilestones;
}
