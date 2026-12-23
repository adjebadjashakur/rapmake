import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";

import { getDb } from "./db/client";
import { ensureSchema } from "./db/ensureSchema";
import {
  attachments,
  profiles,
  projects,
  reportTemplates,
  reports,
  stageDays,
  stageDocuments,
  stageMilestones,
} from "./db/schema";
import type {
  Attachment,
  Profile,
  Project,
  Report,
  ReportTemplateRow,
  StageDay,
  StageDocument,
  StageMilestone,
} from "./db/schema";
import type {
  BackupRestorePayload,
  LogoKind,
  ProjectCreateInput,
  ProjectUpdateInput,
  ReportCreateInput,
  ReportTemplateInput,
  ReportUpdateInput,
  StageDayInput,
  StageDocumentCreateInput,
  StageDocumentUpdateInput,
  StageMilestoneCreateInput,
  StageMilestoneUpdateInput,
} from "./validation";
import { resolveReportConfig } from "./utils/reportConfig";
import {
  deleteFile,
  deleteReportDir,
  getFileBuffer,
  getMimeTypeForStoredFile,
  isAllowedLogo,
  isAllowedUpload,
  saveFile,
  saveLogo,
  validateFileSize,
  validateLogoSize,
} from "./storage/fileStorage";
import {
  generateDailyPdf,
  generateSynthesisPdf,
  generateTimesheetPdf,
  generateWeeklyPdf,
  type SynthesisData,
} from "./utils/pdfGenerator";
import {
  buildTimesheet,
  countOccurrences,
  monthBounds,
  totalHoursFromReports,
  type Timesheet,
} from "./utils/stage";
import { buildReportsCsv, buildReportsMarkdown } from "./utils/exporters";
import { createZip, type ZipEntry } from "./utils/zip";

/**
 * Couche métier partagée par les routes HTTP (`server/api/**`).
 * Les entrées venant du client sont filtrées sur les colonnes connues
 * (pas d'écriture de `id`, `createdAt` ou d'une colonne inexistante).
 */

const REPORT_FIELDS = [
  "reportDate",
  "projectId",
  "startTime",
  "endTime",
  "keyUpdate",
  "summary",
  "tasks",
  "technologies",
  "difficulties",
  "solutions",
  "tomorrowPlan",
  "needsHelp",
  "helpDetails",
  "comments",
  "customFields",
  "includeSignature",
  "signerName",
  "signerRole",
  "signatureDate",
  "includeSupervisorSignature",
  "supervisorSignerName",
  "supervisorSignerRole",
  "supervisorSignatureDate",
  "status",
] as const;

const PROJECT_FIELDS = [
  "name",
  "code",
  "description",
  "color",
  "archived",
] as const;

const PROFILE_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "company",
  "service",
  "position",
  "supervisor",
  "startDate",
  "endDate",
  "subject",
  "project",
  "school",
  "diploma",
  "pedagogicalTutor",
  "weeklyHours",
  "targetHours",
  "remotePolicy",
  "signatureName",
  "signatureRole",
  "supervisorSignatureName",
  "supervisorSignatureRole",
  "pdfSettings",
  "reportConfig",
] as const;

function pick(
  source: Record<string, unknown>,
  keys: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
}

function requireRow<T>(row: T | undefined, message: string): T {
  if (row === undefined) throw new Error(message);
  return row;
}

/* ------------------------------- Profil -------------------------------- */

export async function getProfile(): Promise<Profile | null> {
  await ensureSchema();
  const db = getDb();
  const rows = await db.select().from(profiles).limit(1);
  return rows[0] ?? null;
}

export async function saveProfile(
  data: Record<string, unknown>,
): Promise<Profile> {
  await ensureSchema();
  const db = getDb();
  const values = pick(data, PROFILE_FIELDS) as Partial<
    typeof profiles.$inferInsert
  >;
  const existing = await getProfile();

  if (existing) {
    const rows = await db
      .update(profiles)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(profiles.id, existing.id))
      .returning();
    return requireRow(rows[0], "Profil introuvable après mise à jour");
  }

  const rows = await db
    .insert(profiles)
    .values({ firstName: "", lastName: "", ...values })
    .returning();
  return requireRow(rows[0], "Échec de la création du profil");
}

/* ----------------------------- Logos du profil -------------------------- */

export async function getProfileLogo(kind: LogoKind): Promise<{
  buffer: Buffer;
  fileType: string;
  fileName: string;
} | null> {
  await ensureSchema();
  const profile = await getProfile();
  if (!profile) return null;
  const relativePath =
    kind === "company" ? profile.companyLogo : profile.schoolLogo;
  if (!relativePath) return null;
  const buffer = getFileBuffer(relativePath);
  if (!buffer) return null;
  return {
    buffer,
    fileType: getMimeTypeForStoredFile(relativePath),
    fileName: relativePath.split(/[\\/]/).pop() ?? `logo-${kind}`,
  };
}

export async function uploadProfileLogo(
  kind: LogoKind,
  file: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    size: number;
  },
): Promise<Profile> {
  await ensureSchema();
  if (!validateLogoSize(file.size)) {
    throw new Error("Logo trop volumineux ou vide");
  }
  if (!isAllowedLogo(file.originalName, file.mimeType)) {
    throw new Error("Format de logo non autorisé (PNG ou JPEG uniquement)");
  }
  let profile = await getProfile();
  if (!profile) {
    profile = await saveProfile({});
  }
  const previous =
    kind === "company" ? profile.companyLogo : profile.schoolLogo;
  const { relativePath } = saveLogo(file.buffer, kind, file.originalName);
  try {
    const values =
      kind === "company"
        ? { companyLogo: relativePath, updatedAt: new Date() }
        : { schoolLogo: relativePath, updatedAt: new Date() };
    const rows = await getDb()
      .update(profiles)
      .set(values)
      .where(eq(profiles.id, profile.id))
      .returning();
    const updated = requireRow(
      rows[0],
      "Profil introuvable après la mise à jour du logo",
    );
    if (previous) deleteFile(previous);
    return updated;
  } catch (error) {
    deleteFile(relativePath);
    throw error;
  }
}

export async function deleteProfileLogo(
  kind: LogoKind,
): Promise<Profile | null> {
  await ensureSchema();
  const profile = await getProfile();
  if (!profile) return null;
  const previous =
    kind === "company" ? profile.companyLogo : profile.schoolLogo;
  const values =
    kind === "company"
      ? { companyLogo: null, updatedAt: new Date() }
      : { schoolLogo: null, updatedAt: new Date() };
  const rows = await getDb()
    .update(profiles)
    .set(values)
    .where(eq(profiles.id, profile.id))
    .returning();
  if (previous) deleteFile(previous);
  return rows[0] ?? null;
}

/* --------------------------- Signature du profil ------------------------ */

export type ProfileSignatureKind = "intern" | "supervisor";

function profileSignaturePath(
  profile: Profile | null,
  kind: ProfileSignatureKind,
): string | null {
  if (!profile) return null;
  return kind === "supervisor"
    ? profile.supervisorSignatureImage
    : profile.signatureImage;
}

export async function getProfileSignature(
  kind: ProfileSignatureKind = "intern",
): Promise<{
  buffer: Buffer;
  fileType: string;
  fileName: string;
} | null> {
  await ensureSchema();
  const profile = await getProfile();
  const path = profileSignaturePath(profile, kind);
  if (!path) return null;
  const buffer = getFileBuffer(path);
  if (!buffer) return null;
  return {
    buffer,
    fileType: getMimeTypeForStoredFile(path),
    fileName: path.split(/[\\/]/).pop() ?? "signature.png",
  };
}

export async function uploadProfileSignature(
  file: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    size: number;
  },
  kind: ProfileSignatureKind = "intern",
): Promise<Profile> {
  await ensureSchema();
  if (!validateLogoSize(file.size)) {
    throw new Error("Signature trop volumineuse ou vide");
  }
  if (!isAllowedLogo(file.originalName, file.mimeType)) {
    throw new Error(
      "Format de signature non autorisé (PNG ou JPEG uniquement)",
    );
  }
  let profile = await getProfile();
  if (!profile) {
    profile = await saveProfile({});
  }
  const previous = profileSignaturePath(profile, kind);
  const { relativePath } = saveFile(
    file.buffer,
    "signatures",
    file.originalName,
  );
  try {
    const values =
      kind === "supervisor"
        ? { supervisorSignatureImage: relativePath, updatedAt: new Date() }
        : { signatureImage: relativePath, updatedAt: new Date() };
    const rows = await getDb()
      .update(profiles)
      .set(values)
      .where(eq(profiles.id, profile.id))
      .returning();
    const updated = requireRow(
      rows[0],
      "Profil introuvable après la mise à jour de la signature",
    );
    if (previous) deleteFile(previous);
    return updated;
  } catch (error) {
    deleteFile(relativePath);
    throw error;
  }
}

export async function deleteProfileSignature(
  kind: ProfileSignatureKind = "intern",
): Promise<Profile | null> {
  await ensureSchema();
  const profile = await getProfile();
  if (!profile) return null;
  const previous = profileSignaturePath(profile, kind);
  const values =
    kind === "supervisor"
      ? { supervisorSignatureImage: null, updatedAt: new Date() }
      : { signatureImage: null, updatedAt: new Date() };
  const rows = await getDb()
    .update(profiles)
    .set(values)
    .where(eq(profiles.id, profile.id))
    .returning();
  if (previous) deleteFile(previous);
  return rows[0] ?? null;
}

/* ------------------------------- Projets -------------------------------- */

function normalizeProjectName(name: string): string {
  return name.trim().toLocaleLowerCase("fr-FR");
}

async function projectNameExists(
  name: string,
  excludeId?: string,
): Promise<boolean> {
  const existing = await getDb()
    .select({ id: projects.id, name: projects.name })
    .from(projects);
  const target = normalizeProjectName(name);
  return existing.some(
    (item) =>
      item.id !== excludeId && normalizeProjectName(item.name) === target,
  );
}

export async function getProjects(): Promise<Project[]> {
  await ensureSchema();
  return getDb()
    .select()
    .from(projects)
    .orderBy(asc(projects.archived), asc(projects.name));
}

export async function getProject(id: string): Promise<Project | null> {
  await ensureSchema();
  const rows = await getDb()
    .select()
    .from(projects)
    .where(eq(projects.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function createProject(
  data: ProjectCreateInput,
): Promise<Project> {
  await ensureSchema();
  if (await projectNameExists(data.name)) {
    throw new Error("Un projet porte déjà ce nom");
  }
  const rows = await getDb()
    .insert(projects)
    .values({
      id: randomUUID(),
      name: data.name,
      code: data.code ?? null,
      description: data.description ?? null,
      color: data.color,
      archived: data.archived,
    })
    .returning();
  return requireRow(rows[0], "Échec de la création du projet");
}

export async function updateProject(
  id: string,
  data: ProjectUpdateInput,
): Promise<Project | null> {
  await ensureSchema();
  const existing = await getProject(id);
  if (!existing) return null;
  if (data.name !== undefined && (await projectNameExists(data.name, id))) {
    throw new Error("Un projet porte déjà ce nom");
  }
  const values: Partial<typeof projects.$inferInsert> = {};
  if (data.name !== undefined) values.name = data.name;
  if (data.code !== undefined) values.code = data.code;
  if (data.description !== undefined) values.description = data.description;
  if (data.color !== undefined) values.color = data.color;
  if (data.archived !== undefined) values.archived = data.archived;
  if (Object.keys(values).length === 0) return existing;
  const rows = await getDb()
    .update(projects)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(projects.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deleteProject(id: string): Promise<boolean> {
  await ensureSchema();
  const rows = await getDb()
    .delete(projects)
    .where(eq(projects.id, id))
    .returning({ id: projects.id });
  return rows.length > 0;
}

/* ------------------------------- Modèles ------------------------------- */

export async function getReportTemplates(): Promise<ReportTemplateRow[]> {
  await ensureSchema();
  return getDb()
    .select()
    .from(reportTemplates)
    .orderBy(desc(reportTemplates.updatedAt), desc(reportTemplates.createdAt));
}

export async function createReportTemplate(
  data: ReportTemplateInput,
): Promise<ReportTemplateRow> {
  await ensureSchema();
  const rows = await getDb()
    .insert(reportTemplates)
    .values({
      id: randomUUID(),
      name: data.name,
      tasks: data.tasks,
      technologies: data.technologies,
    })
    .returning();
  return requireRow(rows[0], "Échec de la création du modèle");
}

export async function deleteReportTemplate(id: string): Promise<boolean> {
  await ensureSchema();
  const rows = await getDb()
    .delete(reportTemplates)
    .where(eq(reportTemplates.id, id))
    .returning({ id: reportTemplates.id });
  return rows.length > 0;
}

/**
 * Détecte une violation de contrainte d'unicité PostgreSQL (code 23505).
 * Drizzle encapsule l'erreur `pg` dans `DrizzleQueryError.cause`.
 */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth++) {
    if (typeof current === "object" && current !== null) {
      if (
        "code" in current &&
        (current as { code?: unknown }).code === "23505"
      ) {
        return true;
      }
      current =
        "cause" in current ? (current as { cause?: unknown }).cause : undefined;
    } else {
      break;
    }
  }
  return false;
}

/* ------------------------------ Rapports ------------------------------- */

export async function getReports(filters?: {
  from?: string;
  to?: string;
  status?: string;
  projectId?: string;
  q?: string;
}): Promise<Report[]> {
  await ensureSchema();
  const db = getDb();
  const conditions = [];

  if (filters?.from) conditions.push(gte(reports.reportDate, filters.from));
  if (filters?.to) conditions.push(lte(reports.reportDate, filters.to));
  if (filters?.status) conditions.push(eq(reports.status, filters.status));
  if (filters?.projectId) {
    conditions.push(eq(reports.projectId, filters.projectId));
  }
  const term = filters?.q?.trim();
  if (term) {
    const pattern = `%${term}%`;
    const search = or(
      ilike(reports.reportDate, pattern),
      ilike(reports.keyUpdate, pattern),
      ilike(reports.summary, pattern),
      ilike(reports.difficulties, pattern),
      ilike(reports.solutions, pattern),
      ilike(reports.tomorrowPlan, pattern),
      ilike(reports.comments, pattern),
    );
    if (search) conditions.push(search);
  }

  const query = db
    .select()
    .from(reports)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(reports.reportDate), desc(reports.createdAt));

  return query;
}

export async function getReport(id: string): Promise<Report | null> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select()
    .from(reports)
    .where(eq(reports.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function getReportByDate(
  reportDate: string,
  projectId?: string | null,
): Promise<Report | null> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select()
    .from(reports)
    .where(
      and(
        eq(reports.reportDate, reportDate),
        projectId
          ? eq(reports.projectId, projectId)
          : isNull(reports.projectId),
      ),
    )
    .orderBy(desc(reports.updatedAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function searchAttachmentReportIds(
  query: string,
): Promise<string[]> {
  await ensureSchema();
  const term = query.trim();
  if (!term) return [];
  const db = getDb();
  const rows = await db
    .selectDistinct({ reportId: attachments.reportId })
    .from(attachments)
    .where(ilike(attachments.fileName, `%${term}%`));
  return rows.map((row) => row.reportId);
}

export async function createReport(data: ReportCreateInput): Promise<Report> {
  await ensureSchema();
  if (data.projectId) {
    const project = await getProject(data.projectId);
    if (!project) throw new Error("Projet introuvable");
  }
  const db = getDb();
  const rows = await db
    .insert(reports)
    .values({
      id: randomUUID(),
      reportDate: data.reportDate,
      projectId: data.projectId ?? null,
      startTime: data.startTime ?? null,
      endTime: data.endTime ?? null,
      keyUpdate: data.keyUpdate ?? null,
      summary: data.summary ?? null,
      tasks: data.tasks,
      technologies: data.technologies,
      difficulties: data.difficulties ?? null,
      solutions: data.solutions ?? null,
      tomorrowPlan: data.tomorrowPlan ?? null,
      needsHelp: data.needsHelp,
      helpDetails: data.helpDetails ?? null,
      comments: data.comments ?? null,
      customFields: data.customFields ?? {},
      includeSignature: data.includeSignature ?? false,
      signerName: data.signerName ?? null,
      signerRole: data.signerRole ?? null,
      signatureDate: data.signatureDate ?? null,
      includeSupervisorSignature: data.includeSupervisorSignature ?? false,
      supervisorSignerName: data.supervisorSignerName ?? null,
      supervisorSignerRole: data.supervisorSignerRole ?? null,
      supervisorSignatureDate: data.supervisorSignatureDate ?? null,
      status: data.status,
    })
    .returning();
  return requireRow(rows[0], "Échec de la création du rapport");
}

export async function updateReport(
  id: string,
  data: ReportUpdateInput,
): Promise<Report | null> {
  await ensureSchema();
  if (data.projectId) {
    const project = await getProject(data.projectId);
    if (!project) throw new Error("Projet introuvable");
  }
  const db = getDb();
  const values: Partial<typeof reports.$inferInsert> = {};
  if (data.reportDate !== undefined) values.reportDate = data.reportDate;
  if (data.projectId !== undefined) values.projectId = data.projectId;
  if (data.startTime !== undefined) values.startTime = data.startTime;
  if (data.endTime !== undefined) values.endTime = data.endTime;
  if (data.keyUpdate !== undefined) values.keyUpdate = data.keyUpdate;
  if (data.summary !== undefined) values.summary = data.summary;
  if (data.tasks !== undefined) values.tasks = data.tasks;
  if (data.technologies !== undefined) values.technologies = data.technologies;
  if (data.difficulties !== undefined) values.difficulties = data.difficulties;
  if (data.solutions !== undefined) values.solutions = data.solutions;
  if (data.tomorrowPlan !== undefined) values.tomorrowPlan = data.tomorrowPlan;
  if (data.needsHelp !== undefined) values.needsHelp = data.needsHelp;
  if (data.helpDetails !== undefined) values.helpDetails = data.helpDetails;
  if (data.comments !== undefined) values.comments = data.comments;
  if (data.customFields !== undefined) values.customFields = data.customFields;
  if (data.includeSignature !== undefined) {
    values.includeSignature = data.includeSignature;
  }
  if (data.signerName !== undefined) values.signerName = data.signerName;
  if (data.signerRole !== undefined) values.signerRole = data.signerRole;
  if (data.signatureDate !== undefined) {
    values.signatureDate = data.signatureDate;
  }
  if (data.includeSupervisorSignature !== undefined) {
    values.includeSupervisorSignature = data.includeSupervisorSignature;
  }
  if (data.supervisorSignerName !== undefined) {
    values.supervisorSignerName = data.supervisorSignerName;
  }
  if (data.supervisorSignerRole !== undefined) {
    values.supervisorSignerRole = data.supervisorSignerRole;
  }
  if (data.supervisorSignatureDate !== undefined) {
    values.supervisorSignatureDate = data.supervisorSignatureDate;
  }
  if (data.status !== undefined) values.status = data.status;

  if (Object.keys(values).length === 0) return getReport(id);

  const rows = await db
    .update(reports)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(reports.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deleteReport(id: string): Promise<boolean> {
  await ensureSchema();
  const db = getDb();
  const existing = await db
    .select({ id: reports.id })
    .from(reports)
    .where(eq(reports.id, id))
    .limit(1);
  if (existing.length === 0) return false;

  // Les lignes `attachments` sont supprimées en cascade, mais pas les fichiers.
  const files = await db
    .select()
    .from(attachments)
    .where(eq(attachments.reportId, id));
  for (const file of files) deleteFile(file.filePath);
  deleteReportDir(id);

  await db.delete(reports).where(eq(reports.id, id));
  return true;
}

/* ---------------------------- Pièces jointes ---------------------------- */

export async function getAttachments(reportId: string): Promise<Attachment[]> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select()
    .from(attachments)
    .where(eq(attachments.reportId, reportId))
    .orderBy(desc(attachments.createdAt));
  return rows;
}

export async function uploadAttachment(
  reportId: string,
  file: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    size: number;
  },
): Promise<Attachment> {
  await ensureSchema();
  if (!validateFileSize(file.size)) {
    throw new Error("Fichier trop volumineux");
  }
  if (!isAllowedUpload(file.originalName, file.mimeType)) {
    throw new Error("Type de fichier non autorisé");
  }

  const report = await getReport(reportId);
  if (!report) throw new Error("Rapport introuvable");

  const { relativePath } = saveFile(file.buffer, reportId, file.originalName);
  const db = getDb();
  const rows = await db
    .insert(attachments)
    .values({
      id: randomUUID(),
      reportId,
      fileName: file.originalName,
      fileType: file.mimeType,
      fileSize: file.size,
      filePath: relativePath,
    })
    .returning();
  return requireRow(rows[0], "Échec de l'enregistrement de la pièce jointe");
}

export async function deleteAttachment(id: string): Promise<boolean> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select()
    .from(attachments)
    .where(eq(attachments.id, id))
    .limit(1);
  const attachment = rows[0];
  if (!attachment) return false;
  deleteFile(attachment.filePath);

  await db.delete(attachments).where(eq(attachments.id, id));
  return true;
}

export async function downloadAttachment(id: string): Promise<{
  buffer: Buffer;
  attachment: Attachment;
} | null> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select()
    .from(attachments)
    .where(eq(attachments.id, id))
    .limit(1);
  const attachment = rows[0];
  if (!attachment) return null;

  const buffer = getFileBuffer(attachment.filePath);
  if (!buffer) return null;

  return { buffer, attachment };
}

/* --------------------------- Dossier de stage --------------------------- */

export async function getStageDocuments(): Promise<StageDocument[]> {
  await ensureSchema();
  return getDb()
    .select()
    .from(stageDocuments)
    .orderBy(
      sql`${stageDocuments.dueDate} asc nulls last`,
      asc(stageDocuments.createdAt),
    );
}

export async function getStageDocument(
  id: string,
): Promise<StageDocument | null> {
  await ensureSchema();
  const rows = await getDb()
    .select()
    .from(stageDocuments)
    .where(eq(stageDocuments.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function createStageDocument(
  data: StageDocumentCreateInput,
): Promise<StageDocument> {
  await ensureSchema();
  const rows = await getDb()
    .insert(stageDocuments)
    .values({
      id: randomUUID(),
      name: data.name,
      category: data.category ?? "autre",
      status: data.status ?? "a_faire",
      dueDate: data.dueDate ?? null,
      notes: data.notes ?? null,
    })
    .returning();
  return requireRow(rows[0], "Échec de la création du document");
}

export async function updateStageDocument(
  id: string,
  data: StageDocumentUpdateInput,
): Promise<StageDocument | null> {
  await ensureSchema();
  const values: Partial<typeof stageDocuments.$inferInsert> = {};
  if (data.name !== undefined) values.name = data.name;
  if (data.category !== undefined) values.category = data.category;
  if (data.status !== undefined) values.status = data.status;
  if (data.dueDate !== undefined) values.dueDate = data.dueDate;
  if (data.notes !== undefined) values.notes = data.notes;
  if (Object.keys(values).length === 0) return getStageDocument(id);

  const rows = await getDb()
    .update(stageDocuments)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(stageDocuments.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deleteStageDocument(id: string): Promise<boolean> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select()
    .from(stageDocuments)
    .where(eq(stageDocuments.id, id))
    .limit(1);
  const document = rows[0];
  if (!document) return false;
  if (document.filePath) deleteFile(document.filePath);
  await db.delete(stageDocuments).where(eq(stageDocuments.id, id));
  return true;
}

export async function uploadStageDocumentFile(
  id: string,
  file: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    size: number;
  },
): Promise<StageDocument> {
  await ensureSchema();
  if (!validateFileSize(file.size)) {
    throw new Error("Fichier trop volumineux");
  }
  if (!isAllowedUpload(file.originalName, file.mimeType)) {
    throw new Error("Type de fichier non autorisé");
  }
  const existing = await getStageDocument(id);
  if (!existing) throw new Error("Document introuvable");

  const { relativePath } = saveFile(file.buffer, "stage", file.originalName);
  try {
    const rows = await getDb()
      .update(stageDocuments)
      .set({
        fileName: file.originalName,
        fileType: file.mimeType,
        fileSize: file.size,
        filePath: relativePath,
        updatedAt: new Date(),
      })
      .where(eq(stageDocuments.id, id))
      .returning();
    const updated = requireRow(
      rows[0],
      "Document introuvable après l'enregistrement du fichier",
    );
    if (existing.filePath) deleteFile(existing.filePath);
    return updated;
  } catch (error) {
    deleteFile(relativePath);
    throw error;
  }
}

export async function deleteStageDocumentFile(
  id: string,
): Promise<StageDocument | null> {
  await ensureSchema();
  const existing = await getStageDocument(id);
  if (!existing) return null;
  if (existing.filePath) deleteFile(existing.filePath);
  const rows = await getDb()
    .update(stageDocuments)
    .set({
      fileName: null,
      fileType: null,
      fileSize: null,
      filePath: null,
      updatedAt: new Date(),
    })
    .where(eq(stageDocuments.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function downloadStageDocumentFile(id: string): Promise<{
  buffer: Buffer;
  fileName: string;
  fileType: string;
} | null> {
  await ensureSchema();
  const document = await getStageDocument(id);
  if (!document || !document.filePath) return null;
  const buffer = getFileBuffer(document.filePath);
  if (!buffer) return null;
  return {
    buffer,
    fileName: document.fileName ?? "document",
    fileType: document.fileType ?? "application/octet-stream",
  };
}

export async function getStageMilestones(): Promise<StageMilestone[]> {
  await ensureSchema();
  return getDb()
    .select()
    .from(stageMilestones)
    .orderBy(
      sql`${stageMilestones.dueDate} asc nulls last`,
      asc(stageMilestones.createdAt),
    );
}

export async function getStageMilestone(
  id: string,
): Promise<StageMilestone | null> {
  await ensureSchema();
  const rows = await getDb()
    .select()
    .from(stageMilestones)
    .where(eq(stageMilestones.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function createStageMilestone(
  data: StageMilestoneCreateInput,
): Promise<StageMilestone> {
  await ensureSchema();
  const rows = await getDb()
    .insert(stageMilestones)
    .values({
      id: randomUUID(),
      title: data.title,
      description: data.description ?? null,
      dueDate: data.dueDate ?? null,
      status: data.status ?? "a_faire",
      progress: data.progress ?? 0,
    })
    .returning();
  return requireRow(rows[0], "Échec de la création du jalon");
}

export async function updateStageMilestone(
  id: string,
  data: StageMilestoneUpdateInput,
): Promise<StageMilestone | null> {
  await ensureSchema();
  const values: Partial<typeof stageMilestones.$inferInsert> = {};
  if (data.title !== undefined) values.title = data.title;
  if (data.description !== undefined) values.description = data.description;
  if (data.dueDate !== undefined) values.dueDate = data.dueDate;
  if (data.status !== undefined) values.status = data.status;
  if (data.progress !== undefined) values.progress = data.progress;
  if (Object.keys(values).length === 0) return getStageMilestone(id);

  const rows = await getDb()
    .update(stageMilestones)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(stageMilestones.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deleteStageMilestone(id: string): Promise<boolean> {
  await ensureSchema();
  const rows = await getDb()
    .delete(stageMilestones)
    .where(eq(stageMilestones.id, id))
    .returning({ id: stageMilestones.id });
  return rows.length > 0;
}

export async function getStageDays(filters?: {
  from?: string;
  to?: string;
}): Promise<StageDay[]> {
  await ensureSchema();
  const conditions = [];
  if (filters?.from) conditions.push(gte(stageDays.dayDate, filters.from));
  if (filters?.to) conditions.push(lte(stageDays.dayDate, filters.to));
  return getDb()
    .select()
    .from(stageDays)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(asc(stageDays.dayDate));
}

export async function upsertStageDay(data: StageDayInput): Promise<StageDay> {
  await ensureSchema();
  const note = data.note ?? null;
  const rows = await getDb()
    .insert(stageDays)
    .values({
      id: randomUUID(),
      dayDate: data.dayDate,
      kind: data.kind,
      note,
    })
    .onConflictDoUpdate({
      target: stageDays.dayDate,
      set: { kind: data.kind, note, updatedAt: new Date() },
    })
    .returning();
  return requireRow(rows[0], "Échec de l'enregistrement de la journée");
}

export async function deleteStageDay(dayDate: string): Promise<boolean> {
  await ensureSchema();
  const rows = await getDb()
    .delete(stageDays)
    .where(eq(stageDays.dayDate, dayDate))
    .returning({ id: stageDays.id });
  return rows.length > 0;
}

/* ------------------------------ Sauvegardes ----------------------------- */

export async function getTimesheet(month: string): Promise<Timesheet> {
  await ensureSchema();
  const { first, last } = monthBounds(month);
  const [reportList, dayEntries] = await Promise.all([
    getReports({ from: first, to: last }),
    getStageDays({ from: first, to: last }),
  ]);
  return buildTimesheet(month, reportList, dayEntries);
}

function weekKey(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  const weekday = (date.getUTCDay() + 6) % 7; // lundi = 0
  date.setUTCDate(date.getUTCDate() - weekday);
  return date.toISOString().slice(0, 10);
}

export async function getSynthesisData(
  from?: string,
  to?: string,
): Promise<SynthesisData> {
  await ensureSchema();
  const filters: { from?: string; to?: string } = {};
  if (from) filters.from = from;
  if (to) filters.to = to;
  const reportList = await getReports(filters);
  const sorted = [...reportList].sort((a, b) =>
    a.reportDate.localeCompare(b.reportDate),
  );
  const [documents, milestones] = await Promise.all([
    getStageDocuments(),
    getStageMilestones(),
  ]);

  return {
    from: from ?? null,
    to: to ?? null,
    reportCount: sorted.length,
    weeksCount: new Set(sorted.map((report) => weekKey(report.reportDate)))
      .size,
    totalHours: totalHoursFromReports(sorted),
    tasks: countOccurrences(sorted.flatMap((report) => report.tasks ?? [])),
    technologies: countOccurrences(
      sorted.flatMap((report) => report.technologies ?? []),
    ),
    difficulties: sorted
      .filter((report) => (report.difficulties ?? "").trim())
      .map((report) => ({
        date: report.reportDate,
        text: (report.difficulties ?? "").trim(),
      })),
    solutions: sorted
      .filter((report) => (report.solutions ?? "").trim())
      .map((report) => ({
        date: report.reportDate,
        text: (report.solutions ?? "").trim(),
      })),
    timeline: sorted
      .filter(
        (report) =>
          (report.keyUpdate ?? "").trim() || (report.summary ?? "").trim(),
      )
      .map((report) => ({
        date: report.reportDate,
        keyUpdate: (report.keyUpdate ?? "").trim(),
        summary: (report.summary ?? "").trim(),
      })),
    documents: {
      total: documents.length,
      valide: documents.filter((item) => item.status === "valide").length,
      enCours: documents.filter((item) => item.status === "en_cours").length,
      aFaire: documents.filter((item) => item.status === "a_faire").length,
      items: documents.map((item) => ({
        name: item.name,
        category: item.category,
        status: item.status,
        dueDate: item.dueDate,
      })),
    },
    milestones: {
      total: milestones.length,
      termines: milestones.filter((item) => item.status === "termine").length,
      items: milestones.map((item) => ({
        title: item.title,
        status: item.status,
        progress: item.progress,
        dueDate: item.dueDate,
      })),
    },
  };
}

/* --------------------------- PDF & exports ------------------------------ */

export async function generateDailyPdfBuffer(reportId: string) {
  await ensureSchema();
  const report = await getReport(reportId);
  if (!report) return null;

  const [profile, files, project] = await Promise.all([
    getProfile(),
    getAttachments(reportId),
    report.projectId ? getProject(report.projectId) : Promise.resolve(null),
  ]);

  return {
    report,
    project,
    buffer: await generateDailyPdf(report, profile, files, {
      project,
      config: resolveReportConfig(profile?.reportConfig),
    }),
  };
}

function backupLogo(path?: string | null) {
  if (!path) return null;
  const buffer = getFileBuffer(path);
  if (!buffer) return null;
  const isJpeg = /\.jpe?g$/i.test(path);
  return {
    fileName: `logo.${isJpeg ? "jpg" : "png"}`,
    fileType: getMimeTypeForStoredFile(path),
    contentBase64: buffer.toString("base64"),
  };
}

export async function createBackup() {
  await ensureSchema();
  const profile = await getProfile();
  const dailyReports = await getReports();
  const templates = await getReportTemplates();
  const projectList = await getProjects();
  const documents = await getStageDocuments();
  const milestones = await getStageMilestones();
  const days = await getStageDays();
  const reportsWithFiles = await Promise.all(
    dailyReports.map(async (report) => {
      const files = await getAttachments(report.id);
      const backupFiles = files.map((file) => {
        const buffer = getFileBuffer(file.filePath);
        return {
          id: file.id,
          fileName: file.fileName,
          fileType: file.fileType,
          fileSize: file.fileSize,
          createdAt: file.createdAt,
          contentBase64: buffer?.toString("base64") ?? null,
        };
      });
      return { ...report, attachments: backupFiles };
    }),
  );

  return {
    application: "rapMake",
    formatVersion: 5,
    exportedAt: new Date().toISOString(),
    profile,
    logos: {
      company: backupLogo(profile?.companyLogo),
      school: backupLogo(profile?.schoolLogo),
    },
    signature: backupLogo(profile?.signatureImage),
    supervisorSignature: backupLogo(profile?.supervisorSignatureImage),
    projects: projectList.map((project) => ({
      id: project.id,
      name: project.name,
      code: project.code,
      description: project.description,
      color: project.color,
      archived: project.archived,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    })),
    reports: reportsWithFiles,
    templates,
    stageDocuments: documents.map((document) => {
      const buffer = document.filePath
        ? getFileBuffer(document.filePath)
        : null;
      return {
        id: document.id,
        name: document.name,
        category: document.category,
        status: document.status,
        dueDate: document.dueDate,
        notes: document.notes,
        fileName: document.fileName,
        fileType: document.fileType,
        fileSize: document.fileSize,
        createdAt: document.createdAt,
        updatedAt: document.updatedAt,
        contentBase64: buffer?.toString("base64") ?? null,
      };
    }),
    stageMilestones: milestones.map((milestone) => ({
      id: milestone.id,
      title: milestone.title,
      description: milestone.description,
      dueDate: milestone.dueDate,
      status: milestone.status,
      progress: milestone.progress,
      createdAt: milestone.createdAt,
      updatedAt: milestone.updatedAt,
    })),
    stageDays: days.map((day) => ({
      id: day.id,
      dayDate: day.dayDate,
      kind: day.kind,
      note: day.note,
      createdAt: day.createdAt,
      updatedAt: day.updatedAt,
    })),
  };
}

function backupDate(value: string | undefined, fallback: Date): Date {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

/**
 * Restaure une sauvegarde JSON complète (profil, rapports, pièces jointes,
 * modèles) dans une transaction PostgreSQL. Les fichiers existants sont
 * remplacés ; en cas d'échec, les fichiers écrits sont nettoyés et la base
 * reste inchangée.
 */
export async function restoreBackup(payload: BackupRestorePayload) {
  await ensureSchema();
  const db = getDb();
  const now = new Date();

  const projectRows: (typeof projects.$inferInsert)[] = [];
  const projectIds = new Set<string>();
  for (const project of payload.projects) {
    const projectId = project.id ?? randomUUID();
    if (projectIds.has(projectId)) {
      throw new Error(
        "La sauvegarde contient plusieurs projets avec le même identifiant",
      );
    }
    projectIds.add(projectId);
    const createdAt = backupDate(project.createdAt, now);
    projectRows.push({
      id: projectId,
      name: project.name,
      code: project.code ?? null,
      description: project.description ?? null,
      color: project.color,
      archived: project.archived,
      createdAt,
      updatedAt: backupDate(project.updatedAt, createdAt),
    });
  }

  const reportRows: (typeof reports.$inferInsert)[] = [];
  const prepared: { reportId: string; files: PreparedAttachment[] }[] = [];

  for (const report of payload.reports) {
    const reportId = report.id ?? randomUUID();
    let projectId: string | null = null;
    if (report.projectId) {
      if (!projectIds.has(report.projectId)) {
        throw new Error(
          "Un rapport référence un projet introuvable dans la sauvegarde",
        );
      }
      projectId = report.projectId;
    }
    const createdAt = backupDate(report.createdAt, now);
    reportRows.push({
      id: reportId,
      reportDate: report.reportDate,
      projectId,
      startTime: report.startTime ?? null,
      endTime: report.endTime ?? null,
      keyUpdate: report.keyUpdate ?? null,
      summary: report.summary ?? null,
      tasks: report.tasks ?? [],
      technologies: report.technologies ?? [],
      difficulties: report.difficulties ?? null,
      solutions: report.solutions ?? null,
      tomorrowPlan: report.tomorrowPlan ?? null,
      needsHelp: report.needsHelp,
      helpDetails: report.helpDetails ?? null,
      comments: report.comments ?? null,
      customFields: report.customFields ?? {},
      includeSignature: report.includeSignature ?? false,
      signerName: report.signerName ?? null,
      signerRole: report.signerRole ?? null,
      signatureDate: report.signatureDate ?? null,
      includeSupervisorSignature: report.includeSupervisorSignature ?? false,
      supervisorSignerName: report.supervisorSignerName ?? null,
      supervisorSignerRole: report.supervisorSignerRole ?? null,
      supervisorSignatureDate: report.supervisorSignatureDate ?? null,
      status: report.status,
      createdAt,
      updatedAt: backupDate(report.updatedAt, createdAt),
    });

    const files: PreparedAttachment[] = [];
    for (const file of report.attachments) {
      if (!file.contentBase64) continue;
      const buffer = Buffer.from(file.contentBase64, "base64");
      if (buffer.length === 0) continue;
      if (!validateFileSize(buffer.length)) {
        throw new Error(`Pièce jointe trop volumineuse : ${file.fileName}`);
      }
      const mimeType = file.fileType || "application/octet-stream";
      if (!isAllowedUpload(file.fileName, mimeType)) {
        throw new Error(`Type de fichier non autorisé : ${file.fileName}`);
      }
      files.push({
        id: file.id ?? randomUUID(),
        reportId,
        fileName: file.fileName,
        fileType: mimeType,
        fileSize: file.fileSize || buffer.length,
        createdAt: backupDate(file.createdAt, now),
        buffer,
      });
    }
    prepared.push({ reportId, files });
  }

  const reportKeys = new Set(
    reportRows.map((row) => `${row.reportDate}::${row.projectId ?? ""}`),
  );
  if (reportKeys.size !== reportRows.length) {
    throw new Error(
      "La sauvegarde contient plusieurs rapports pour la même date et le même projet",
    );
  }

  // Logos (entreprise / école) — PNG ou JPEG uniquement.
  const preparedLogos: PreparedLogo[] = [];
  for (const kind of ["company", "school"] as const) {
    const logo = payload.logos?.[kind];
    if (!logo?.contentBase64) continue;
    const buffer = Buffer.from(logo.contentBase64, "base64");
    if (buffer.length === 0) continue;
    if (!validateLogoSize(buffer.length)) {
      throw new Error(`Logo trop volumineux : ${logo.fileName}`);
    }
    if (!isAllowedLogo(logo.fileName, logo.fileType)) {
      throw new Error(`Format de logo non autorisé : ${logo.fileName}`);
    }
    preparedLogos.push({ kind, fileName: logo.fileName, buffer });
  }

  // Signatures électroniques (stagiaire et maître de stage, PNG ou JPEG).
  const prepareSignature = (
    file:
      | {
          fileName?: string | undefined;
          fileType?: string | undefined;
          contentBase64?: string | null | undefined;
        }
      | null
      | undefined,
    fallbackName: string,
  ): { fileName: string; buffer: Buffer } | null => {
    if (!file?.contentBase64) return null;
    const buffer = Buffer.from(file.contentBase64, "base64");
    if (buffer.length === 0) return null;
    const fileName = file.fileName || fallbackName;
    const fileType = file.fileType || "image/png";
    if (!validateLogoSize(buffer.length)) {
      throw new Error(`Signature trop volumineuse : ${fileName}`);
    }
    if (!isAllowedLogo(fileName, fileType)) {
      throw new Error(`Format de signature non autorisé : ${fileName}`);
    }
    return { fileName, buffer };
  };
  const preparedSignature = prepareSignature(
    payload.signature,
    "signature.png",
  );
  const preparedSupervisorSignature = prepareSignature(
    payload.supervisorSignature,
    "signature-maitre-de-stage.png",
  );

  // Documents de stage (métadonnées + fichier éventuel).
  const stageDocumentRows: (typeof stageDocuments.$inferInsert)[] = [];
  const preparedStageFiles: PreparedStageFile[] = [];
  for (const document of payload.stageDocuments) {
    const documentId = document.id ?? randomUUID();
    let fileInfo: {
      fileName: string;
      fileType: string;
      fileSize: number;
    } | null = null;
    if (document.contentBase64) {
      const buffer = Buffer.from(document.contentBase64, "base64");
      if (buffer.length > 0) {
        const fileName = (document.fileName || document.name || "document")
          .trim()
          .slice(0, 255);
        const mimeType = document.fileType || "application/octet-stream";
        if (!validateFileSize(buffer.length)) {
          throw new Error(`Fichier trop volumineux : ${fileName}`);
        }
        if (!isAllowedUpload(fileName, mimeType)) {
          throw new Error(`Type de fichier non autorisé : ${fileName}`);
        }
        const fileSize = document.fileSize || buffer.length;
        preparedStageFiles.push({
          documentId,
          fileName,
          fileType: mimeType,
          fileSize,
          buffer,
        });
        fileInfo = { fileName, fileType: mimeType, fileSize };
      }
    }
    const createdAt = backupDate(document.createdAt, now);
    stageDocumentRows.push({
      id: documentId,
      name: document.name,
      category: document.category ?? "autre",
      status: document.status ?? "a_faire",
      dueDate: document.dueDate ?? null,
      notes: document.notes ?? null,
      fileName: fileInfo?.fileName ?? null,
      fileType: fileInfo?.fileType ?? null,
      fileSize: fileInfo?.fileSize ?? null,
      filePath: null,
      createdAt,
      updatedAt: backupDate(document.updatedAt, createdAt),
    });
  }

  const stageMilestoneRows: (typeof stageMilestones.$inferInsert)[] =
    payload.stageMilestones.map((milestone) => {
      const createdAt = backupDate(milestone.createdAt, now);
      return {
        ...(milestone.id ? { id: milestone.id } : {}),
        title: milestone.title,
        description: milestone.description ?? null,
        dueDate: milestone.dueDate ?? null,
        status: milestone.status ?? "a_faire",
        progress: milestone.progress ?? 0,
        createdAt,
        updatedAt: backupDate(milestone.updatedAt, createdAt),
      };
    });

  const stageDayRows: (typeof stageDays.$inferInsert)[] = payload.stageDays.map(
    (day) => {
      const createdAt = backupDate(day.createdAt, now);
      return {
        ...(day.id ? { id: day.id } : {}),
        dayDate: day.dayDate,
        kind: day.kind,
        note: day.note ?? null,
        createdAt,
        updatedAt: backupDate(day.updatedAt, createdAt),
      };
    },
  );

  if (
    new Set(stageDayRows.map((row) => row.dayDate)).size !== stageDayRows.length
  ) {
    throw new Error(
      "La sauvegarde contient plusieurs journées pour la même date",
    );
  }

  const writtenPaths: string[] = [];
  const savedAttachments: { relativePath: string; file: PreparedAttachment }[] =
    [];
  const savedStageFiles: { relativePath: string; file: PreparedStageFile }[] =
    [];
  const savedLogos: { relativePath: string; kind: LogoKind }[] = [];
  let savedSignaturePath: string | null = null;
  let savedSupervisorSignaturePath: string | null = null;

  try {
    for (const group of prepared) {
      for (const file of group.files) {
        const { relativePath } = saveFile(
          file.buffer,
          group.reportId,
          file.fileName,
        );
        writtenPaths.push(relativePath);
        savedAttachments.push({ relativePath, file });
      }
    }
    for (const file of preparedStageFiles) {
      const { relativePath } = saveFile(file.buffer, "stage", file.fileName);
      writtenPaths.push(relativePath);
      savedStageFiles.push({ relativePath, file });
    }
    for (const logo of preparedLogos) {
      const { relativePath } = saveLogo(logo.buffer, logo.kind, logo.fileName);
      writtenPaths.push(relativePath);
      savedLogos.push({ relativePath, kind: logo.kind });
    }
    if (preparedSignature) {
      const { relativePath } = saveFile(
        preparedSignature.buffer,
        "signatures",
        preparedSignature.fileName,
      );
      writtenPaths.push(relativePath);
      savedSignaturePath = relativePath;
    }
    if (preparedSupervisorSignature) {
      const { relativePath } = saveFile(
        preparedSupervisorSignature.buffer,
        "signatures",
        preparedSupervisorSignature.fileName,
      );
      writtenPaths.push(relativePath);
      savedSupervisorSignaturePath = relativePath;
    }
  } catch (error) {
    for (const relativePath of writtenPaths) deleteFile(relativePath);
    throw error;
  }

  let previousFiles: string[] = [];
  try {
    await db.transaction(async (tx) => {
      const existingAttachments = await tx
        .select({ filePath: attachments.filePath })
        .from(attachments);
      const existingDocuments = await tx
        .select({ filePath: stageDocuments.filePath })
        .from(stageDocuments);
      const existingProfiles = await tx
        .select({
          companyLogo: profiles.companyLogo,
          schoolLogo: profiles.schoolLogo,
          signatureImage: profiles.signatureImage,
          supervisorSignatureImage: profiles.supervisorSignatureImage,
        })
        .from(profiles);
      previousFiles = [
        ...existingAttachments.map((row) => row.filePath),
        ...existingDocuments.map((row) => row.filePath),
        ...existingProfiles.flatMap((row) => [
          row.companyLogo,
          row.schoolLogo,
          row.signatureImage,
          row.supervisorSignatureImage,
        ]),
      ].filter((path): path is string => Boolean(path));

      await tx.delete(attachments);
      await tx.delete(reports);
      await tx.delete(projects);
      await tx.delete(stageDocuments);
      await tx.delete(stageMilestones);
      await tx.delete(stageDays);
      await tx.delete(reportTemplates);
      await tx.delete(profiles);

      const logoPaths: Partial<{
        companyLogo: string | null;
        schoolLogo: string | null;
      }> = {};
      for (const saved of savedLogos) {
        if (saved.kind === "company")
          logoPaths.companyLogo = saved.relativePath;
        else logoPaths.schoolLogo = saved.relativePath;
      }

      if (
        payload.profile ||
        savedLogos.length > 0 ||
        savedSignaturePath !== null ||
        savedSupervisorSignaturePath !== null
      ) {
        const values = payload.profile
          ? (pick(
              payload.profile as unknown as Record<string, unknown>,
              PROFILE_FIELDS,
            ) as Partial<typeof profiles.$inferInsert>)
          : {};
        await tx.insert(profiles).values({
          ...(payload.profile?.id ? { id: payload.profile.id } : {}),
          firstName: "",
          lastName: "",
          ...values,
          ...logoPaths,
          signatureImage: savedSignaturePath,
          supervisorSignatureImage: savedSupervisorSignaturePath,
          createdAt: payload.profile
            ? backupDate(payload.profile.createdAt, now)
            : now,
          updatedAt: payload.profile
            ? backupDate(payload.profile.updatedAt, now)
            : now,
        });
      }

      if (projectRows.length) {
        await tx.insert(projects).values(projectRows);
      }

      if (reportRows.length) {
        await tx.insert(reports).values(reportRows);
      }

      if (savedAttachments.length) {
        await tx.insert(attachments).values(
          savedAttachments.map(({ relativePath, file }) => ({
            id: file.id,
            reportId: file.reportId,
            fileName: file.fileName,
            fileType: file.fileType,
            fileSize: file.fileSize,
            filePath: relativePath,
            createdAt: file.createdAt,
          })),
        );
      }

      if (stageDocumentRows.length) {
        const pathByDocument = new Map(
          savedStageFiles.map(({ relativePath, file }) => [
            file.documentId,
            relativePath,
          ]),
        );
        await tx.insert(stageDocuments).values(
          stageDocumentRows.map((row) => ({
            ...row,
            filePath: row.id ? (pathByDocument.get(row.id) ?? null) : null,
          })),
        );
      }

      if (stageMilestoneRows.length) {
        await tx.insert(stageMilestones).values(stageMilestoneRows);
      }

      if (stageDayRows.length) {
        await tx.insert(stageDays).values(stageDayRows);
      }

      if (payload.templates.length) {
        await tx.insert(reportTemplates).values(
          payload.templates.map((template) => ({
            ...(template.id ? { id: template.id } : {}),
            name: template.name,
            tasks: template.tasks ?? [],
            technologies: template.technologies ?? [],
            createdAt: backupDate(template.createdAt, now),
            updatedAt: backupDate(template.updatedAt, now),
          })),
        );
      }
    });
  } catch (error) {
    for (const relativePath of writtenPaths) deleteFile(relativePath);
    throw error;
  }

  for (const relativePath of previousFiles) deleteFile(relativePath);

  return {
    profileRestored:
      payload.profile ||
      savedLogos.length > 0 ||
      savedSignaturePath ||
      savedSupervisorSignaturePath
        ? 1
        : 0,
    projectsRestored: projectRows.length,
    reportsRestored: reportRows.length,
    attachmentsRestored: savedAttachments.length,
    templatesRestored: payload.templates.length,
    logosRestored: savedLogos.length,
    signatureRestored: savedSignaturePath ? 1 : 0,
    supervisorSignatureRestored: savedSupervisorSignaturePath ? 1 : 0,
    stageDocumentsRestored: stageDocumentRows.length,
    stageMilestonesRestored: stageMilestoneRows.length,
    stageDaysRestored: stageDayRows.length,
  };
}

type PreparedAttachment = {
  id: string;
  reportId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: Date;
  buffer: Buffer;
};

type PreparedStageFile = {
  documentId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  buffer: Buffer;
};

type PreparedLogo = {
  kind: LogoKind;
  fileName: string;
  buffer: Buffer;
};

export async function generateWeeklyPdfBuffer(
  from: string,
  to: string,
  weekNo?: number,
  projectId?: string,
) {
  await ensureSchema();
  const [reportList, profile, projectList] = await Promise.all([
    getReports({ from, to, ...(projectId ? { projectId } : {}) }),
    getProfile(),
    getProjects(),
  ]);
  const attachmentLists = await Promise.all(
    reportList.map((report) => getAttachments(report.id)),
  );

  return generateWeeklyPdf(
    reportList,
    profile,
    from,
    to,
    weekNo,
    attachmentLists.flat(),
    projectList,
  );
}

/* ------------------------ Relevé, bilan & exports ----------------------- */

export async function generateTimesheetPdfBuffer(month: string) {
  const timesheet = await getTimesheet(month);
  const profile = await getProfile();
  const buffer = await generateTimesheetPdf(timesheet, profile);
  return { buffer, timesheet };
}

export async function generateSynthesisPdfBuffer(from?: string, to?: string) {
  const data = await getSynthesisData(from, to);
  const profile = await getProfile();
  const buffer = await generateSynthesisPdf(data, profile);
  return { buffer, data };
}

type ExportFilters = {
  from?: string;
  to?: string;
  status?: string;
  projectId?: string;
  q?: string;
};

export async function exportReportsMarkdown(
  filters?: ExportFilters,
): Promise<string> {
  const [reportList, profile, projectList] = await Promise.all([
    getReports(filters),
    getProfile(),
    getProjects(),
  ]);
  return buildReportsMarkdown(reportList, profile, projectList);
}

export async function exportReportsCsv(
  filters?: ExportFilters,
): Promise<string> {
  const [reportList, projectList, profile] = await Promise.all([
    getReports(filters),
    getProjects(),
    getProfile(),
  ]);
  return buildReportsCsv(
    reportList,
    projectList,
    profile?.reportConfig,
    profile,
  );
}

function safeZipName(name: string): string {
  const withoutControl = Array.from(name)
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join("");
  const cleaned = withoutControl
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/^\.+/, "")
    .trim();
  return cleaned.slice(0, 120) || "fichier";
}

/**
 * Archive ZIP complète : sauvegarde JSON, journal Markdown, CSV, dossier de
 * stage, PDF journaliers et bilan, relevés mensuels et pièces jointes.
 */
export async function generateZipExport(
  filters?: ExportFilters,
): Promise<Buffer> {
  await ensureSchema();
  const profile = await getProfile();
  const projectList = await getProjects();
  const projectById = new Map(
    projectList.map((project) => [project.id, project]),
  );
  const reportList = await getReports(filters);
  const sorted = [...reportList].sort((a, b) =>
    a.reportDate.localeCompare(b.reportDate),
  );
  const dayFilters: { from?: string; to?: string } = {};
  if (filters?.from) dayFilters.from = filters.from;
  if (filters?.to) dayFilters.to = filters.to;
  const [documents, milestones, days, backup] = await Promise.all([
    getStageDocuments(),
    getStageMilestones(),
    getStageDays(dayFilters),
    createBackup(),
  ]);

  const entries: ZipEntry[] = [];
  entries.push({
    path: "sauvegarde-rapMake.json",
    data: JSON.stringify(backup, null, 2),
  });
  entries.push({
    path: "journal-de-stage.md",
    data: buildReportsMarkdown(sorted, profile, projectList),
  });
  entries.push({
    path: "rapports.csv",
    data: buildReportsCsv(sorted, projectList, profile?.reportConfig, profile),
  });
  entries.push({
    path: "dossier-de-stage.json",
    data: JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        profile,
        projects: projectList,
        documents: documents.map(({ filePath, ...document }) => ({
          ...document,
          hasFile: Boolean(filePath),
        })),
        milestones,
        days,
      },
      null,
      2,
    ),
  });

  const config = resolveReportConfig(profile?.reportConfig);
  for (const report of sorted) {
    const attachments = await getAttachments(report.id);
    const files = attachments
      .map((file) => ({
        file,
        buffer: getFileBuffer(file.filePath),
      }))
      .filter(
        (item): item is { file: Attachment; buffer: Buffer } =>
          item.buffer !== null,
      );
    const project = report.projectId
      ? (projectById.get(report.projectId) ?? null)
      : null;
    const dailyPdf = await generateDailyPdf(report, profile, attachments, {
      project,
      config,
    });
    const folder = project
      ? `rapports/${report.reportDate}/${safeZipName(project.name)}`
      : `rapports/${report.reportDate}`;
    entries.push({
      path: `${folder}/rapport-journalier.pdf`,
      data: dailyPdf,
    });
    files.forEach(({ file, buffer }, index) => {
      entries.push({
        path: `${folder}/pieces-jointes/${String(index + 1).padStart(2, "0")}-${safeZipName(file.fileName)}`,
        data: buffer,
      });
    });
  }

  const months = Array.from(
    new Set([
      ...sorted.map((report) => report.reportDate.slice(0, 7)),
      ...days.map((day) => day.dayDate.slice(0, 7)),
    ]),
  ).sort();
  for (const month of months) {
    const timesheet = await getTimesheet(month);
    const pdf = await generateTimesheetPdf(timesheet, profile);
    entries.push({
      path: `releves/releve-${month}.pdf`,
      data: pdf,
    });
  }

  const synthesis = await getSynthesisData(filters?.from, filters?.to);
  const synthesisPdf = await generateSynthesisPdf(synthesis, profile);
  entries.push({ path: "bilan-de-stage.pdf", data: synthesisPdf });

  return createZip(entries);
}
