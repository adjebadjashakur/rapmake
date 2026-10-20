/**
 * Client HTTP de l'API (voir `server/api/**`).
 * En dev, Vite proxifie `/api` vers le serveur Nitro (`npm run dev:api`).
 */
const API_BASE = "/api";

async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.message || `Erreur API : ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

/* ------------------------------- Profil -------------------------------- */

export async function apiGetProfile() {
  return fetchApi<Profile | null>("/profile");
}

export async function apiSaveProfile(profile: ProfileInput) {
  return fetchApi<Profile>("/profile", {
    method: "POST",
    body: JSON.stringify(profile),
  });
}

/* ------------------------------ Rapports ------------------------------- */

export async function apiGetReports() {
  return fetchApi<DailyReport[]>("/reports");
}

export async function apiGetReport(id: string) {
  return fetchApi<DailyReport>(`/reports/${id}`);
}

export async function apiGetReportByDate(date: string) {
  return fetchApi<DailyReport | null>(`/reports/by-date/${date}`);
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
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.message || `Échec de l'envoi : ${res.status}`);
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

export function apiWeeklyPdfUrl(from: string, to: string, weekNo?: number) {
  const params = new URLSearchParams({ from, to });
  if (weekNo && weekNo > 0) params.set("weekNo", String(weekNo));
  return `${API_BASE}/pdf/weekly?${params.toString()}`;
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
  createdAt: string;
  updatedAt: string;
};

export type ProfileInput = Omit<Profile, "id" | "createdAt" | "updatedAt">;

export type ReportStatus = "brouillon" | "termine" | "archive";

export type DailyReport = {
  id: string;
  reportDate: string;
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
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
};

export type ReportInput = Omit<DailyReport, "id" | "createdAt" | "updatedAt">;

export type Attachment = {
  id: string;
  reportId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  filePath: string;
  createdAt: string;
};
