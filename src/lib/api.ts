import type { PdfSettings } from "./pdfSettings";
import type { ReportConfig } from "./reportConfig";

/**
 * Client HTTP de l'API (voir `server/api/**`).
 * En dev, Vite proxifie `/api` vers le serveur Nitro (`npm run dev:api`).
 */
const API_BASE = "/api";

async function readErrorMessage(res: Response): Promise<string> {
  const fallback = `Erreur API : ${res.status}`;
  try {
    const payload = (await res.json()) as {
      message?: string;
      statusMessage?: string;
      error?: string | { message?: string };
    };
    if (typeof payload.message === "string" && payload.message) {
      return payload.message;
    }
    if (typeof payload.statusMessage === "string" && payload.statusMessage) {
      return payload.statusMessage;
    }
    if (typeof payload.error === "string" && payload.error) {
      return payload.error;
    }
    return fallback;
  } catch {
    return res.statusText || fallback;
  }
}

async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }

  if (res.status === 204) return undefined as T;
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return (await res.text()) as T;
  return res.json();
}

/* ------------------------------- Profil -------------------------------- */

export async function apiGetProfile() {
  return fetchApi<Profile | null>("/profile");
}

export async function apiSaveProfile(profile: Partial<ProfileInput>) {
  return fetchApi<Profile>("/profile", {
    method: "POST",
    body: JSON.stringify(profile),
  });
}

export async function apiSavePdfSettings(settings: PdfSettings) {
  return fetchApi<Profile>("/profile", {
    method: "POST",
    body: JSON.stringify({ pdfSettings: settings }),
  });
}

export type LogoKind = "company" | "school";

export function apiLogoUrl(kind: LogoKind, cacheKey?: string | number) {
  const base = `${API_BASE}/profile/logo/${kind}`;
  return cacheKey !== undefined ? `${base}?v=${cacheKey}` : base;
}

export async function apiUploadLogo(kind: LogoKind, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/profile/logo/${kind}`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error(await readErrorMessage(res));
  return (await res.json()) as Profile;
}

export async function apiDeleteLogo(kind: LogoKind) {
  return fetchApi<Profile | { success: true }>(`/profile/logo/${kind}`, {
    method: "DELETE",
  });
}

export function apiSignatureUrl(cacheKey?: string | number) {
  const base = `${API_BASE}/profile/signature`;
  return cacheKey !== undefined ? `${base}?v=${cacheKey}` : base;
}

export function apiSupervisorSignatureUrl(cacheKey?: string | number) {
  const base = `${API_BASE}/profile/supervisor-signature`;
  return cacheKey !== undefined ? `${base}?v=${cacheKey}` : base;
}

async function uploadSignatureFile(path: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error(await readErrorMessage(res));
  return (await res.json()) as Profile;
}

export async function apiUploadSignature(file: File) {
  return uploadSignatureFile("/profile/signature", file);
}

export async function apiDeleteSignature() {
  return fetchApi<Profile | { success: true }>("/profile/signature", {
    method: "DELETE",
  });
}

export async function apiUploadSupervisorSignature(file: File) {
  return uploadSignatureFile("/profile/supervisor-signature", file);
}

export async function apiDeleteSupervisorSignature() {
  return fetchApi<Profile | { success: true }>(
    "/profile/supervisor-signature",
    {
      method: "DELETE",
    },
  );
}

/* ------------------------------- Projets ------------------------------- */

export type Project = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  color: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProjectInput = {
  name: string;
  code?: string | null;
  description?: string | null;
  color?: string;
  archived?: boolean;
};

export async function apiGetProjects() {
  return fetchApi<Project[]>("/projects");
}

export async function apiGetProject(id: string) {
  return fetchApi<Project>(`/projects/${id}`);
}

export async function apiCreateProject(input: ProjectInput) {
  return fetchApi<Project>("/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function apiUpdateProject(
  id: string,
  input: Partial<ProjectInput>,
) {
  return fetchApi<Project>(`/projects/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function apiDeleteProject(id: string) {
  return fetchApi<void>(`/projects/${id}`, { method: "DELETE" });
}

/* ------------------------------ Rapports ------------------------------- */

export async function apiGetReports(filters?: {
  from?: string;
  to?: string;
  status?: ReportStatus;
  projectId?: string;
  q?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.from) params.set("from", filters.from);
  if (filters?.to) params.set("to", filters.to);
  if (filters?.status) params.set("status", filters.status);
  if (filters?.projectId) params.set("projectId", filters.projectId);
  if (filters?.q) params.set("q", filters.q);
  const query = params.toString();
  return fetchApi<DailyReport[]>(`/reports${query ? `?${query}` : ""}`);
}

export async function apiGetReport(id: string) {
  return fetchApi<DailyReport>(`/reports/${id}`);
}

export async function apiGetReportByDate(
  date: string,
  projectId?: string | null,
) {
  const params = new URLSearchParams();
  if (projectId) params.set("projectId", projectId);
  const query = params.toString();
  return fetchApi<DailyReport | null>(
    `/reports/by-date/${date}${query ? `?${query}` : ""}`,
  );
}

export async function apiCreateReport(report: ReportInput) {
  return fetchApi<DailyReport>("/reports", {
    method: "POST",
    body: JSON.stringify(report),
  });
}

export async function apiUpdateReport(
  id: string,
  report: Partial<ReportInput>,
) {
  return fetchApi<DailyReport>(`/reports/${id}`, {
    method: "PUT",
    body: JSON.stringify(report),
  });
}

export async function apiDeleteReport(id: string) {
  return fetchApi<void>(`/reports/${id}`, { method: "DELETE" });
}

/* ------------------------------ Modèles ------------------------------- */

export async function apiGetTemplates() {
  return fetchApi<ReportTemplate[]>("/templates");
}

export async function apiCreateTemplate(input: {
  name: string;
  tasks: string[];
  technologies: string[];
}) {
  return fetchApi<ReportTemplate>("/templates", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function apiDeleteTemplate(id: string) {
  return fetchApi<void>(`/templates/${id}`, { method: "DELETE" });
}

/* --------------------------- Dossier de stage --------------------------- */

export async function apiGetStageDocuments() {
  return fetchApi<StageDocument[]>("/stage/documents");
}

export async function apiCreateStageDocument(input: StageDocumentInput) {
  return fetchApi<StageDocument>("/stage/documents", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function apiUpdateStageDocument(
  id: string,
  input: Partial<StageDocumentInput>,
) {
  return fetchApi<StageDocument>(`/stage/documents/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function apiDeleteStageDocument(id: string) {
  return fetchApi<void>(`/stage/documents/${id}`, { method: "DELETE" });
}

export async function apiUploadStageDocumentFile(id: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/stage/documents/${id}/file`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error(await readErrorMessage(res));
  return (await res.json()) as StageDocument;
}

export async function apiDeleteStageDocumentFile(id: string) {
  return fetchApi<StageDocument>(`/stage/documents/${id}/file`, {
    method: "DELETE",
  });
}

export function apiStageDocumentFileUrl(id: string, preview = false) {
  return `${API_BASE}/stage/documents/${id}/file${preview ? "?preview=true" : ""}`;
}

export async function apiGetStageMilestones() {
  return fetchApi<StageMilestone[]>("/stage/milestones");
}

export async function apiCreateStageMilestone(input: StageMilestoneInput) {
  return fetchApi<StageMilestone>("/stage/milestones", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function apiUpdateStageMilestone(
  id: string,
  input: Partial<StageMilestoneInput>,
) {
  return fetchApi<StageMilestone>(`/stage/milestones/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function apiDeleteStageMilestone(id: string) {
  return fetchApi<void>(`/stage/milestones/${id}`, { method: "DELETE" });
}

export async function apiGetTimesheet(month: string) {
  return fetchApi<Timesheet>(
    `/stage/timesheet?month=${encodeURIComponent(month)}`,
  );
}

export async function apiSaveStageDay(input: StageDayInput) {
  return fetchApi<StageDay>("/stage/days", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function apiDeleteStageDay(dayDate: string) {
  return fetchApi<void>(`/stage/days/${encodeURIComponent(dayDate)}`, {
    method: "DELETE",
  });
}

/* ------------------------------ Sauvegarde ----------------------------- */

export type BackupRestoreResult = {
  success: boolean;
  profileRestored: number;
  projectsRestored: number;
  reportsRestored: number;
  attachmentsRestored: number;
  templatesRestored: number;
  logosRestored: number;
  signatureRestored: number;
  supervisorSignatureRestored: number;
  stageDocumentsRestored: number;
  stageMilestonesRestored: number;
  stageDaysRestored: number;
};

export async function apiRestoreBackup(payload: unknown) {
  return fetchApi<BackupRestoreResult>("/backup/restore", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/* --------------------------- Pièces jointes ---------------------------- */

export async function apiGetAttachments(reportId: string) {
  return fetchApi<Attachment[]>(`/reports/${reportId}/attachments`);
}

export async function apiSearchAttachmentReportIds(query: string) {
  return fetchApi<string[]>(
    `/attachments/search?q=${encodeURIComponent(query)}`,
  );
}

export async function apiUploadAttachment(reportId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/reports/${reportId}/attachments`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }

  return res.json() as Promise<Attachment>;
}

export async function apiDeleteAttachment(id: string) {
  return fetchApi<void>(`/attachments/${id}`, { method: "DELETE" });
}

export function apiDownloadAttachmentUrl(id: string) {
  return `${API_BASE}/attachments/${id}/download`;
}

export function apiPreviewAttachmentUrl(id: string) {
  return `${API_BASE}/attachments/${id}/preview`;
}

/* --------------------------------- PDF --------------------------------- */

export function apiDailyPdfUrl(id: string, preview = false) {
  return `${API_BASE}/pdf/daily/${id}${preview ? "?preview=true" : ""}`;
}

export function apiWeeklyPdfUrl(
  from: string,
  to: string,
  weekNo?: number,
  projectId?: string,
) {
  const params = new URLSearchParams({ from, to });
  if (weekNo && weekNo > 0) params.set("weekNo", String(weekNo));
  if (projectId) params.set("projectId", projectId);
  return `${API_BASE}/pdf/weekly?${params.toString()}`;
}

export function apiTimesheetPdfUrl(month: string, preview = false) {
  const params = new URLSearchParams({ month });
  if (preview) params.set("preview", "true");
  return `${API_BASE}/pdf/timesheet?${params.toString()}`;
}

export function apiSynthesisPdfUrl(
  from?: string,
  to?: string,
  preview = false,
) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (preview) params.set("preview", "true");
  const query = params.toString();
  return `${API_BASE}/pdf/synthesis${query ? `?${query}` : ""}`;
}

export function apiExportUrl(
  format: "markdown" | "csv" | "zip",
  filters?: {
    from?: string;
    to?: string;
    status?: ReportStatus;
    projectId?: string;
  },
) {
  const params = new URLSearchParams();
  if (filters?.from) params.set("from", filters.from);
  if (filters?.to) params.set("to", filters.to);
  if (filters?.status) params.set("status", filters.status);
  if (filters?.projectId) params.set("projectId", filters.projectId);
  const query = params.toString();
  return `${API_BASE}/export/${format}${query ? `?${query}` : ""}`;
}

export function apiBackupUrl() {
  return `${API_BASE}/backup`;
}

/* ------------------------- Types (miroir backend) ---------------------- */

export type Profile = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  service: string | null;
  position: string | null;
  supervisor: string | null;
  startDate: string | null;
  endDate: string | null;
  subject: string | null;
  project: string | null;
  school: string | null;
  diploma: string | null;
  pedagogicalTutor: string | null;
  weeklyHours: number | null;
  targetHours: number | null;
  remotePolicy: string | null;
  companyLogo: string | null;
  schoolLogo: string | null;
  signatureName: string | null;
  signatureRole: string | null;
  signatureImage: string | null;
  supervisorSignatureName: string | null;
  supervisorSignatureRole: string | null;
  supervisorSignatureImage: string | null;
  pdfSettings: PdfSettings | null;
  reportConfig: ReportConfig | null;
  createdAt: string;
  updatedAt: string;
};

export type ProfileInput = Omit<
  Profile,
  | "id"
  | "createdAt"
  | "updatedAt"
  | "companyLogo"
  | "schoolLogo"
  | "signatureImage"
  | "supervisorSignatureImage"
>;

export type ReportStatus = "brouillon" | "termine" | "archive";

export type ReportCustomFields = Record<string, string | string[]>;

export type DailyReport = {
  id: string;
  reportDate: string;
  projectId: string | null;
  startTime: string | null;
  endTime: string | null;
  keyUpdate: string | null;
  summary: string | null;
  tasks: string[];
  technologies: string[];
  difficulties: string | null;
  solutions: string | null;
  tomorrowPlan: string | null;
  needsHelp: boolean;
  helpDetails: string | null;
  comments: string | null;
  customFields: ReportCustomFields;
  includeSignature: boolean;
  signerName: string | null;
  signerRole: string | null;
  signatureDate: string | null;
  includeSupervisorSignature: boolean;
  supervisorSignerName: string | null;
  supervisorSignerRole: string | null;
  supervisorSignatureDate: string | null;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
};

export type ReportInput = Omit<DailyReport, "id" | "createdAt" | "updatedAt">;

export type ReportTemplate = {
  id: string;
  name: string;
  tasks: string[];
  technologies: string[];
  createdAt: string;
  updatedAt: string;
};

export type Attachment = {
  id: string;
  reportId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  filePath: string;
  createdAt: string;
};

/* --------------------------- Types dossier ------------------------------ */

export type StageDocumentCategory =
  | "convention"
  | "attestation"
  | "livret"
  | "rapport"
  | "evaluation"
  | "checklist"
  | "autre";

export type StageDocumentStatus = "a_faire" | "en_cours" | "valide";

export type StageDocument = {
  id: string;
  name: string;
  category: StageDocumentCategory;
  status: StageDocumentStatus;
  dueDate: string | null;
  notes: string | null;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  filePath: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StageDocumentInput = {
  name: string;
  category?: StageDocumentCategory;
  status?: StageDocumentStatus;
  dueDate?: string | null;
  notes?: string | null;
};

export type StageMilestoneStatus = "a_faire" | "en_cours" | "termine";

export type StageMilestone = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: StageMilestoneStatus;
  progress: number;
  createdAt: string;
  updatedAt: string;
};

export type StageMilestoneInput = {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  status?: StageMilestoneStatus;
  progress?: number;
};

export type StageDayKind =
  "presentiel" | "teletravail" | "absence" | "conge" | "ferie";

export type StageDay = {
  id: string;
  dayDate: string;
  kind: StageDayKind;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StageDayInput = {
  dayDate: string;
  kind: StageDayKind;
  note?: string | null;
};

export type TimesheetStatus = StageDayKind | "non_renseigne" | "a_completer";

export type TimesheetRow = {
  date: string;
  weekday: string;
  reportId: string | null;
  startTime: string | null;
  endTime: string | null;
  hours: number;
  kind: StageDayKind | null;
  status: TimesheetStatus;
  label: string;
  note: string | null;
  isWorked: boolean;
  isRemote: boolean;
  isAbsent: boolean;
};

export type Timesheet = {
  month: string;
  label: string;
  rows: TimesheetRow[];
  totals: {
    workedDays: number;
    remoteDays: number;
    absentDays: number;
    hours: number;
    reportCount: number;
  };
};
