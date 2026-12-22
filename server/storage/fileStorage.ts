import {
  existsSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  unlinkSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
import { basename, extname, join, relative, resolve, sep } from "node:path";

/** Dossier des pièces jointes (absolu, ex. `<projet>/uploads`). */
const UPLOAD_DIR = resolve(process.env["UPLOAD_DIR"] || "uploads");
const parsedMaxFileSize = Number.parseInt(
  process.env["MAX_FILE_SIZE"] || "",
  10,
);
const MAX_FILE_SIZE =
  Number.isFinite(parsedMaxFileSize) && parsedMaxFileSize > 0
    ? parsedMaxFileSize
    : 10485760; // 10 Mo par défaut

/** Extensions autorisées pour les pièces jointes (pas de SVG/HTML/JS). */
const ALLOWED_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "pdf",
  "txt",
  "csv",
  "json",
  "md",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "odt",
  "ods",
  "odp",
  "rtf",
  "zip",
]);

const BLOCKED_MIME_TYPES = new Set([
  "image/svg+xml",
  "text/html",
  "application/xhtml+xml",
  "application/javascript",
  "text/javascript",
  "application/x-httpd-php",
  "application/x-sh",
]);

/** Logos d'entreprise / d'école : PNG ou JPEG uniquement (intégrables dans jsPDF). */
const ALLOWED_LOGO_EXTENSIONS = new Set(["png", "jpg", "jpeg"]);
const ALLOWED_LOGO_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
]);
const MAX_LOGO_SIZE = 2 * 1024 * 1024; // 2 Mo

export function getMaxFileSize(): number {
  return MAX_FILE_SIZE;
}

export function getMaxLogoSize(): number {
  return MAX_LOGO_SIZE;
}

export function validateFileSize(size: number): boolean {
  return size > 0 && size <= MAX_FILE_SIZE;
}

export function validateLogoSize(size: number): boolean {
  return size > 0 && size <= MAX_LOGO_SIZE;
}

/** Vérifie qu'un logo est bien une image PNG ou JPEG (pas de SVG). */
export function isAllowedLogo(fileName: string, mimeType: string): boolean {
  const extension = extname(fileName).toLowerCase().slice(1);
  if (!ALLOWED_LOGO_EXTENSIONS.has(extension)) return false;
  const mime =
    (mimeType || "application/octet-stream")
      .toLowerCase()
      .split(";")[0]
      ?.trim() ?? "";
  return ALLOWED_LOGO_MIME_TYPES.has(mime);
}

export function getMimeTypeForStoredFile(relativePath: string): string {
  switch (extname(relativePath).toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    default:
      return "application/octet-stream";
  }
}

/** Vérifie l'extension et le type MIME déclaré avant d'enregistrer un fichier. */
export function isAllowedUpload(fileName: string, mimeType: string): boolean {
  const extension = extname(fileName).toLowerCase().slice(1);
  if (!ALLOWED_EXTENSIONS.has(extension)) return false;
  const mime =
    (mimeType || "application/octet-stream")
      .toLowerCase()
      .split(";")[0]
      ?.trim() ?? "";
  if (BLOCKED_MIME_TYPES.has(mime)) return false;
  if (mime.includes("javascript")) return false;
  return true;
}

export function ensureUploadDir(): string {
  if (!existsSync(UPLOAD_DIR)) {
    mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  return UPLOAD_DIR;
}

const SAFE_SEGMENT = /^[a-zA-Z0-9_-]+$/;

/** Refuse tout chemin qui sortirait du dossier `UPLOAD_DIR`. */
function resolveStoredPath(relativePath: string): string | null {
  if (!relativePath) return null;
  const candidate = resolve(UPLOAD_DIR, relativePath);
  if (candidate === UPLOAD_DIR) return null;
  if (!candidate.startsWith(`${UPLOAD_DIR}${sep}`)) return null;
  return candidate;
}

function getUploadPath(reportId: string, originalName: string): string {
  if (!SAFE_SEGMENT.test(reportId)) {
    throw new Error("Identifiant de rapport invalide");
  }
  const reportDir = join(ensureUploadDir(), reportId);
  if (!existsSync(reportDir)) {
    mkdirSync(reportDir, { recursive: true });
  }
  const safeName =
    originalName
      .replace(/[^\w.-]/g, "_")
      .replace(/\.{2,}/g, ".")
      .replace(/^\.+/, "")
      .slice(0, 120) || "fichier";
  const extension = extname(safeName);
  const nameWithoutExt = basename(safeName, extension) || "fichier";
  const unique = `${Date.now()}-${randomBytes(4).toString("hex")}`;
  return join(reportDir, `${unique}-${nameWithoutExt}${extension}`);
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
  writeFileSync(filePath, buffer, { flag: "wx" });
  return { filePath, relativePath: relative(UPLOAD_DIR, filePath) };
}

export function deleteFile(relativePath: string): boolean {
  try {
    const filePath = resolveStoredPath(relativePath);
    if (!filePath || !existsSync(filePath)) return false;
    unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
}

export function getFileBuffer(relativePath: string): Buffer | null {
  try {
    const filePath = resolveStoredPath(relativePath);
    if (!filePath || !existsSync(filePath)) return null;
    return readFileSync(filePath);
  } catch {
    return null;
  }
}

/** Enregistre un logo dans `UPLOAD_DIR/logos/`. */
export function saveLogo(
  buffer: Buffer,
  kind: "company" | "school",
  originalName: string,
): { filePath: string; relativePath: string } {
  const prefix = kind === "school" ? "ecole" : "entreprise";
  return saveFile(buffer, "logos", `${prefix}-${originalName}`);
}

/** Supprime le dossier d'un rapport (et ce qu'il contient encore). */
export function deleteReportDir(reportId: string): void {
  try {
    if (!SAFE_SEGMENT.test(reportId)) return;
    const reportDir = join(UPLOAD_DIR, reportId);
    if (!existsSync(reportDir)) return;
    rmSync(reportDir, { recursive: true, force: true });
  } catch {
    // dossier déjà absent : rien à faire
  }
}
