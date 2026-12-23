export const REPORT_CHAPTER_TYPES = [
  "text",
  "textarea",
  "list",
  "boolean",
] as const;

export type ReportChapterType = (typeof REPORT_CHAPTER_TYPES)[number];

export type ReportChapter = {
  id: string;
  label: string;
  type: ReportChapterType;
  enabled: boolean;
};

export type ReportConfig = {
  chapters: ReportChapter[];
};

export const REPORT_CUSTOM_FIELD_PREFIX = "custom_";
export const REPORT_CUSTOM_FIELD_ID_RE = /^custom_[a-zA-Z0-9_-]{1,40}$/;

export const BUILTIN_REPORT_CHAPTERS = [
  {
    id: "keyUpdate",
    label: "Mise à jour clé",
    type: "text",
    enabled: true,
  },
  {
    id: "summary",
    label: "Résumé du travail",
    type: "textarea",
    enabled: true,
  },
  {
    id: "tasks",
    label: "Tâches réalisées",
    type: "list",
    enabled: true,
  },
  {
    id: "technologies",
    label: "Technologies utilisées",
    type: "list",
    enabled: true,
  },
  {
    id: "difficulties",
    label: "Difficultés rencontrées",
    type: "textarea",
    enabled: true,
  },
  {
    id: "solutions",
    label: "Solutions / apprentissages",
    type: "textarea",
    enabled: true,
  },
  {
    id: "tomorrowPlan",
    label: "Travail prévu pour demain",
    type: "textarea",
    enabled: true,
  },
  {
    id: "needsHelp",
    label: "Besoin d'aide ou de support ?",
    type: "boolean",
    enabled: true,
  },
  {
    id: "helpDetails",
    label: "Détails du besoin d'aide",
    type: "textarea",
    enabled: true,
  },
  {
    id: "comments",
    label: "Commentaires supplémentaires",
    type: "textarea",
    enabled: true,
  },
] as const satisfies readonly ReportChapter[];

export const BUILTIN_REPORT_CHAPTER_IDS = BUILTIN_REPORT_CHAPTERS.map(
  (chapter) => chapter.id,
) as [
  (typeof BUILTIN_REPORT_CHAPTERS)[number]["id"],
  ...(typeof BUILTIN_REPORT_CHAPTERS)[number]["id"][],
];

export const BUILTIN_REPORT_CHAPTER_ID_SET = new Set<string>(
  BUILTIN_REPORT_CHAPTER_IDS,
);

export const DEFAULT_REPORT_CONFIG: ReportConfig = {
  chapters: BUILTIN_REPORT_CHAPTERS.map((chapter) => ({ ...chapter })),
};

function isChapterType(value: unknown): value is ReportChapterType {
  return (
    typeof value === "string" &&
    (REPORT_CHAPTER_TYPES as readonly string[]).includes(value)
  );
}

/**
 * Complète une configuration enregistrée avec les chapitres par défaut
 * manquants (montée de version) et ignore les entrées invalides.
 */
export function resolveReportConfig(
  config?: ReportConfig | null | undefined,
): ReportConfig {
  const saved = Array.isArray(config?.chapters) ? config.chapters : null;
  if (!saved) {
    return {
      chapters: BUILTIN_REPORT_CHAPTERS.map((chapter) => ({ ...chapter })),
    };
  }

  const seen = new Set<string>();
  const chapters: ReportChapter[] = [];
  for (const raw of saved) {
    if (!raw || typeof raw !== "object") continue;
    const id = typeof raw.id === "string" ? raw.id.trim() : "";
    if (!id || seen.has(id)) continue;
    const isBuiltin = BUILTIN_REPORT_CHAPTER_ID_SET.has(id);
    const isCustom = REPORT_CUSTOM_FIELD_ID_RE.test(id);
    if (!isBuiltin && !isCustom) continue;
    const label =
      typeof raw.label === "string" && raw.label.trim()
        ? raw.label.trim().slice(0, 80)
        : (BUILTIN_REPORT_CHAPTERS.find((chapter) => chapter.id === id)
            ?.label ?? "Chapitre");
    let type: ReportChapterType = isChapterType(raw.type) ? raw.type : "text";
    if (id === "needsHelp") type = "boolean";
    if (isCustom && type === "boolean") type = "textarea";
    if (isBuiltin && id !== "needsHelp" && type === "boolean")
      type = "textarea";
    chapters.push({
      id,
      label,
      type,
      enabled: raw.enabled !== false,
    });
    seen.add(id);
  }

  for (const builtin of BUILTIN_REPORT_CHAPTERS) {
    if (!seen.has(builtin.id)) {
      chapters.push({ ...builtin });
    }
  }

  return { chapters };
}

export const REPORT_CHAPTER_TYPE_OPTIONS: {
  value: Exclude<ReportChapterType, "boolean">;
  label: string;
  description: string;
}[] = [
  {
    value: "text",
    label: "Texte court",
    description: "Une ligne de texte (titre, indicateur…).",
  },
  {
    value: "textarea",
    label: "Texte long",
    description: "Paragraphe ou description détaillée.",
  },
  {
    value: "list",
    label: "Liste d'éléments",
    description: "Plusieurs entrées ajoutées une par une.",
  },
];
