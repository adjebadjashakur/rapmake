import {
  existsSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  unlinkSync,
} from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";

/** Dossier des pièces jointes (absolu, ex. `<projet>/uploads`). */
const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR || "uploads");
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || "10485760"); // 10 Mo par défaut

export function ensureUploadDir(): string {
  if (!existsSync(UPLOAD_DIR)) {
    mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  return UPLOAD_DIR;
}

function getUploadPath(reportId: string, originalName: string): string {
  const reportDir = join(ensureUploadDir(), reportId);
  if (!existsSync(reportDir)) {
    mkdirSync(reportDir, { recursive: true });
  }
  const timestamp = Date.now();
  const safeName = originalName.replace(/[^\w.-]/g, "_");
  const extension = extname(safeName);
  const nameWithoutExt = basename(safeName, extension);
  return join(reportDir, `${timestamp}-${nameWithoutExt}${extension}`);
}

/**
 * Enregistre le fichier dans `UPLOAD_DIR/<reportId>/`.
 * `relativePath` (ex. `<reportId>/1699999999-capture.png`) est ce qui est stocké en base.
 */
export function saveFile(
  buffer: Buffer,
  reportId: string,
  originalName: string,
): { filePath: string; relativePath: string } {
  const filePath = getUploadPath(reportId, originalName);
  writeFileSync(filePath, buffer);
  return { filePath, relativePath: relative(UPLOAD_DIR, filePath) };
}

export function deleteFile(relativePath: string): boolean {
  try {
    const filePath = join(UPLOAD_DIR, relativePath);
    if (!existsSync(filePath)) return false;
    unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
}

export function getFileBuffer(relativePath: string): Buffer | null {
  try {
    const filePath = join(UPLOAD_DIR, relativePath);
    return existsSync(filePath) ? readFileSync(filePath) : null;
  } catch {
    return null;
  }
}

/** Supprime le dossier d'un rapport (et ce qu'il contient encore). */
export function deleteReportDir(reportId: string): void {
  try {
    rmSync(join(UPLOAD_DIR, reportId), { recursive: true, force: true });
  } catch {
    // dossier déjà absent : rien à faire
  }
}

export function validateFileSize(size: number): boolean {
  return size <= MAX_FILE_SIZE;
}
