import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, ilike, lte } from "drizzle-orm";

import { getDb } from "./db/client";
import { ensureSchema } from "./db/ensureSchema";
import { attachments, profiles, reports } from "./db/schema";
import type { Attachment, Profile, Report } from "./db/schema";
import {
  deleteFile,
  deleteReportDir,
  getFileBuffer,
  saveFile,
  validateFileSize,
} from "./storage/fileStorage";
import { generateDailyPdf, generateWeeklyPdf } from "./utils/pdfGenerator";

/**
 * Couche métier partagée par les routes HTTP (`server/api/**`).
 * Les entrées venant du client sont filtrées sur les colonnes connues
 * (pas d'écriture de `id`, `createdAt` ou d'une colonne inexistante).
 */

const REPORT_FIELDS = [
  "reportDate",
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
  "status",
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
  const values = pick(data, PROFILE_FIELDS);
  const existing = await getProfile();

  if (existing) {
    const rows = await db
      .update(profiles)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(profiles.id, existing.id))
      .returning();
    return rows[0];
  }

  const rows = await db
    .insert(profiles)
    .values({ firstName: "", lastName: "", ...values })
    .returning();
  return rows[0];
}

/* ------------------------------ Rapports ------------------------------- */

export async function getReports(filters?: {
  from?: string;
  to?: string;
}): Promise<Report[]> {
  await ensureSchema();
  const db = getDb();
  const conditions = [];

  if (filters?.from) conditions.push(gte(reports.reportDate, filters.from));
  if (filters?.to) conditions.push(lte(reports.reportDate, filters.to));

  const query = db
    .select()
    .from(reports)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(reports.reportDate));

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
): Promise<Report | null> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select()
    .from(reports)
    .where(eq(reports.reportDate, reportDate))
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

export async function createReport(
  data: Record<string, unknown>,
): Promise<Report> {
  await ensureSchema();
  const db = getDb();
  const values = pick(data, REPORT_FIELDS);
  const rows = await db
    .insert(reports)
    .values({
      ...values,
      id: randomUUID(),
      tasks: (values.tasks as string[]) ?? [],
      technologies: (values.technologies as string[]) ?? [],
      status: (values.status as string) ?? "brouillon",
    })
    .returning();
  return rows[0];
}

export async function updateReport(
  id: string,
  data: Record<string, unknown>,
): Promise<Report | null> {
  await ensureSchema();
  const db = getDb();
  const values = pick(data, REPORT_FIELDS);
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
  return db
    .select()
    .from(attachments)
    .where(eq(attachments.reportId, reportId))
    .orderBy(desc(attachments.createdAt));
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
  return rows[0];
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
  if (attachment) deleteFile(attachment.filePath);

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

/* --------------------------------- PDF --------------------------------- */

export async function generateDailyPdfBuffer(reportId: string) {
  await ensureSchema();
  const report = await getReport(reportId);
  if (!report) return null;

  const profile = await getProfile();
  const files = await getAttachments(reportId);

  return {
    report,
    buffer: await generateDailyPdf(report, profile, files),
  };
}

export async function createBackup() {
  await ensureSchema();
  const profile = await getProfile();
  const dailyReports = await getReports();
  const reportsWithFiles = await Promise.all(
    dailyReports.map(async (report) => {
      const files = await getAttachments(report.id);
      const backupFiles = files.map((file) => {
        const buffer = getFileBuffer(file.filePath);
        return {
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
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    profile,
    reports: reportsWithFiles,
  };
}

export async function generateWeeklyPdfBuffer(
  from: string,
  to: string,
  weekNo?: number,
) {
  await ensureSchema();
  const reportList = await getReports({ from, to });
  const profile = await getProfile();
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
  );
}
