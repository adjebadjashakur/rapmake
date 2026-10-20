import type { Profile } from "./api";

/** « Prénom Nom » */
export function fullName(profile?: Profile | null): string {
  return [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
}

/** « 2,4 Mo » */
export function formatSize(bytes?: number | null): string {
  if (!bytes) return "0 o";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}

export const STATUS_LABEL: Record<string, string> = {
  brouillon: "Brouillon",
  termine: "Terminé",
  archive: "Archivé",
};
