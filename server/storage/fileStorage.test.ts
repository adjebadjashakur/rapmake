// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  mkdtempSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let storage: typeof import("./fileStorage");
let uploadDir: string;

beforeAll(async () => {
  uploadDir = mkdtempSync(join(tmpdir(), "rapmaker-storage-test-"));
  process.env["UPLOAD_DIR"] = uploadDir;
  process.env["MAX_FILE_SIZE"] = "1024";
  storage = await import("./fileStorage");
});

afterAll(() => {
  rmSync(uploadDir, { recursive: true, force: true });
});

describe("contrôle des fichiers envoyés", () => {
  it("autorise les types courants et bloque les types dangereux", () => {
    expect(storage.isAllowedUpload("capture.png", "image/png")).toBe(true);
    expect(storage.isAllowedUpload("rapport.pdf", "application/pdf")).toBe(
      true,
    );
    expect(storage.isAllowedUpload("archive.zip", "application/zip")).toBe(
      true,
    );
    expect(storage.isAllowedUpload("page.html", "text/html")).toBe(false);
    expect(storage.isAllowedUpload("logo.svg", "image/svg+xml")).toBe(false);
    expect(storage.isAllowedUpload("script.js", "text/javascript")).toBe(false);
    expect(
      storage.isAllowedUpload("virus.exe", "application/octet-stream"),
    ).toBe(false);
    expect(storage.isAllowedUpload("sans-extension", "text/plain")).toBe(false);
  });

  it("vérifie la taille maximale", () => {
    expect(storage.validateFileSize(0)).toBe(false);
    expect(storage.validateFileSize(1)).toBe(true);
    expect(storage.validateFileSize(1024)).toBe(true);
    expect(storage.validateFileSize(1025)).toBe(false);
  });

  it("autorise uniquement les logos PNG et JPEG", () => {
    expect(storage.isAllowedLogo("logo.png", "image/png")).toBe(true);
    expect(storage.isAllowedLogo("logo.JPG", "image/jpeg")).toBe(true);
    expect(storage.isAllowedLogo("logo.jpeg", "image/jpg")).toBe(true);
    expect(storage.isAllowedLogo("logo.svg", "image/svg+xml")).toBe(false);
    expect(storage.isAllowedLogo("logo.png", "image/svg+xml")).toBe(false);
    expect(storage.isAllowedLogo("logo.webp", "image/webp")).toBe(false);
    expect(storage.isAllowedLogo("logo", "image/png")).toBe(false);

    expect(storage.getMaxLogoSize()).toBe(2 * 1024 * 1024);
    expect(storage.validateLogoSize(0)).toBe(false);
    expect(storage.validateLogoSize(1)).toBe(true);
    expect(storage.validateLogoSize(2 * 1024 * 1024)).toBe(true);
    expect(storage.validateLogoSize(2 * 1024 * 1024 + 1)).toBe(false);

    expect(storage.getMimeTypeForStoredFile("logos/ecole-logo.png")).toBe(
      "image/png",
    );
    expect(storage.getMimeTypeForStoredFile("logos/entreprise-logo.JPEG")).toBe(
      "image/jpeg",
    );
    expect(storage.getMimeTypeForStoredFile("rapport.pdf")).toBe(
      "application/octet-stream",
    );
  });
});

describe("stockage local", () => {
  const reportId = "11111111-1111-4111-8111-111111111111";

  it("enregistre les fichiers avec un chemin sûr et unique", () => {
    const first = storage.saveFile(
      Buffer.from("contenu-1"),
      reportId,
      "../../photo.png",
    );
    const second = storage.saveFile(
      Buffer.from("contenu-2"),
      reportId,
      "../../photo.png",
    );

    expect(first.relativePath).not.toContain("..");
    expect(first.filePath.startsWith(uploadDir)).toBe(true);
    expect(first.relativePath).not.toBe(second.relativePath);
    expect(existsSync(first.filePath)).toBe(true);
    expect(readFileSync(first.filePath).toString()).toBe("contenu-1");
    expect(storage.getFileBuffer(first.relativePath)?.toString()).toBe(
      "contenu-1",
    );
  });

  it("refuse les traversées de répertoire", () => {
    expect(storage.getFileBuffer("../../etc/passwd")).toBeNull();
    expect(storage.deleteFile("../fichier-inexistant")).toBe(false);
    expect(() =>
      storage.saveFile(Buffer.from("x"), "../evasion", "test.png"),
    ).toThrow();
  });

  it("enregistre les logos dans un dossier dédié avec un nom sûr", () => {
    const logo = storage.saveLogo(
      Buffer.from("png"),
      "school",
      "../../logo école.png",
    );
    expect(logo.relativePath.startsWith(`logos${"/"}`)).toBe(true);
    expect(logo.relativePath).not.toContain("..");
    expect(logo.relativePath).toContain("ecole-");
    expect(existsSync(logo.filePath)).toBe(true);
    expect(storage.getFileBuffer(logo.relativePath)?.toString()).toBe("png");
    expect(storage.deleteFile(logo.relativePath)).toBe(true);
  });

  it("supprime les fichiers et dossiers de rapport", () => {
    const created = storage.saveFile(
      Buffer.from("a-supprimer"),
      reportId,
      "note.txt",
    );
    expect(storage.deleteFile(created.relativePath)).toBe(true);
    expect(storage.deleteFile(created.relativePath)).toBe(false);

    const outsideDir = mkdtempSync(join(tmpdir(), "rapmaker-outside-"));
    const outsideMarker = join(outsideDir, "marqueur.txt");
    writeFileSync(outsideMarker, "à conserver");
    storage.deleteReportDir(`../${outsideDir.split("/").pop()}`);
    expect(existsSync(outsideMarker)).toBe(true);
    rmSync(outsideDir, { recursive: true, force: true });

    storage.deleteReportDir(reportId);
    expect(existsSync(join(uploadDir, reportId))).toBe(false);
  });
});
