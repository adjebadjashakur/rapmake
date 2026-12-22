import { z } from "zod";

import {
  PDF_ALIGNMENTS,
  PDF_COVER_TONES,
  PDF_FONTS,
  PDF_FOOTER_TEXT_MAX_LENGTH,
  PDF_HEX_COLOR_RE,
  PDF_LAYOUTS,
  PDF_LOGO_SIZES,
  PDF_STYLES,
  PDF_WATERMARK_MAX_LENGTH,
  resolvePdfSettings,
} from "./utils/pdfTheme";

/**
 * Schémas de validation partagés par les routes API (`server/api/**`).
 * Les erreurs sont converties en HTTP 400 par `parseBody` / `parseQuery`
 * (`server/utils/request.ts`).
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const reportStatusSchema = z.enum(["brouillon", "termine", "archive"], {
  error: "Statut invalide (brouillon, termine ou archive)",
});

export const uuidSchema = z
  .string({ error: "Identifiant invalide" })
  .trim()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    "Identifiant invalide",
  );

export const dateOnlySchema = z
  .string({ error: "Date obligatoire au format AAAA-MM-JJ" })
  .trim()
  .regex(DATE_RE, "Date attendue au format AAAA-MM-JJ")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Date invalide");

const optionalNullableText = (max: number, label: string) =>
  z
    .string({ error: `${label} : texte attendu` })
    .trim()
    .max(max, `${label} : ${max} caractères maximum`)
    .nullish()
    .transform((value) => (value === "" ? null : value))
    .optional();

const optionalTime = z
  .string({ error: "Heure attendue au format HH:MM" })
  .trim()
  .refine((value) => value === "" || TIME_RE.test(value), {
    message: "Heure attendue au format HH:MM",
  })
  .nullish()
  .transform((value) => (value === "" || value === null ? null : value))
  .optional();

const optionalNullableDate = z
  .union([dateOnlySchema, z.literal(""), z.null()], {
    error: "Date attendue au format AAAA-MM-JJ",
  })
  .transform((value) => (value === "" ? null : value))
  .optional();

const optionalNullableInt = (
  label: string,
  min: number,
  max: number,
  unit = "",
) =>
  z
    .union(
      [
        z
          .number({ error: `${label} : nombre attendu` })
          .int(`${label} : nombre entier attendu`)
          .min(min, `${label} : ${min}${unit} minimum`)
          .max(max, `${label} : ${max}${unit} maximum`),
        z.literal(""),
        z.null(),
      ],
      { error: `${label} : nombre attendu` },
    )
    .transform((value) => (value === "" ? null : value))
    .optional();

const stringListSchema = z
  .array(
    z
      .string({ error: "Texte attendu" })
      .trim()
      .min(1, "Valeur vide interdite")
      .max(150, "150 caractères maximum"),
    { error: "Liste de textes attendue" },
  )
  .max(100, "100 éléments maximum");

/* ------------------------------ Rapports ------------------------------- */

const reportTextFields = {
  keyUpdate: optionalNullableText(5000, "Mise à jour clé"),
  summary: optionalNullableText(20000, "Résumé"),
  difficulties: optionalNullableText(10000, "Difficultés"),
  solutions: optionalNullableText(10000, "Solutions"),
  tomorrowPlan: optionalNullableText(10000, "Travail prévu"),
  helpDetails: optionalNullableText(10000, "Détails du besoin d'aide"),
  comments: optionalNullableText(10000, "Commentaires"),
};

export const reportCreateSchema = z.object({
  reportDate: dateOnlySchema,
  startTime: optionalTime,
  endTime: optionalTime,
  ...reportTextFields,
  tasks: stringListSchema.default([]),
  technologies: stringListSchema.default([]),
  needsHelp: z.boolean({ error: "Valeur booléenne attendue" }).default(false),
  status: reportStatusSchema.default("brouillon"),
});

export const reportUpdateSchema = z.object({
  reportDate: dateOnlySchema.optional(),
  startTime: optionalTime,
  endTime: optionalTime,
  ...reportTextFields,
  tasks: stringListSchema.optional(),
  technologies: stringListSchema.optional(),
  needsHelp: z.boolean({ error: "Valeur booléenne attendue" }).optional(),
  status: reportStatusSchema.optional(),
});

export const reportsQuerySchema = z
  .object({
    from: dateOnlySchema.optional(),
    to: dateOnlySchema.optional(),
    status: reportStatusSchema.optional(),
    q: z
      .string({ error: "Recherche invalide" })
      .trim()
      .max(200, "Recherche : 200 caractères maximum")
      .optional(),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "La date de début doit précéder la date de fin",
    path: ["from"],
  });

export const weeklyPdfQuerySchema = z
  .object({
    from: dateOnlySchema,
    to: dateOnlySchema,
    weekNo: z.coerce
      .number({ error: "Numéro de semaine invalide" })
      .int("Numéro de semaine invalide")
      .min(1, "Numéro de semaine invalide")
      .max(520, "Numéro de semaine invalide")
      .optional(),
  })
  .refine((query) => query.from <= query.to, {
    message: "La date de début doit précéder la date de fin",
    path: ["from"],
  });

export const attachmentsSearchQuerySchema = z.object({
  q: z
    .string({ error: "Recherche invalide" })
    .trim()
    .max(200, "Recherche : 200 caractères maximum")
    .default(""),
});

/* -------------------------------- Profil -------------------------------- */

const pdfHexColor = (label: string) =>
  z
    .string({ error: `${label} : texte attendu` })
    .trim()
    .regex(PDF_HEX_COLOR_RE, `${label} invalide (format #RRGGBB)`)
    .transform((value) => value.toLowerCase());

export const pdfSettingsSchema = z
  .object({
    style: z
      .enum(PDF_STYLES, { error: "Style de PDF invalide" })
      .default("classique"),
    accentColor: pdfHexColor("Couleur d'accent").optional(),
    secondaryColor: pdfHexColor("Couleur secondaire").optional(),
    alignment: z
      .enum(PDF_ALIGNMENTS, { error: "Alignement de PDF invalide" })
      .default("left"),
    layout: z
      .enum(PDF_LAYOUTS, { error: "Disposition de PDF invalide" })
      .default("standard"),
    fontFamily: z
      .enum(PDF_FONTS, { error: "Police de PDF invalide" })
      .optional(),
    coverTone: z
      .enum(PDF_COVER_TONES, { error: "Ambiance de couverture invalide" })
      .default("auto"),
    logoSize: z
      .enum(PDF_LOGO_SIZES, { error: "Taille de logo invalide" })
      .default("medium"),
    watermarkText: z
      .string({ error: "Filigrane : texte attendu" })
      .trim()
      .max(
        PDF_WATERMARK_MAX_LENGTH,
        `Filigrane : ${PDF_WATERMARK_MAX_LENGTH} caractères maximum`,
      )
      .default(""),
    footerText: z
      .string({ error: "Texte de pied de page : texte attendu" })
      .trim()
      .max(
        PDF_FOOTER_TEXT_MAX_LENGTH,
        `Texte de pied de page : ${PDF_FOOTER_TEXT_MAX_LENGTH} caractères maximum`,
      )
      .default(""),
    showCover: z
      .boolean({ error: "Option d'affichage invalide" })
      .default(true),
    showToc: z.boolean({ error: "Option d'affichage invalide" }).default(true),
    showLogos: z
      .boolean({ error: "Option d'affichage invalide" })
      .default(true),
    showStageInfo: z
      .boolean({ error: "Option d'affichage invalide" })
      .default(true),
    showConfidentiality: z
      .boolean({ error: "Option d'affichage invalide" })
      .default(true),
    showVisa: z.boolean({ error: "Option d'affichage invalide" }).default(true),
    showFooter: z
      .boolean({ error: "Option d'affichage invalide" })
      .default(true),
    showPageNumbers: z
      .boolean({ error: "Option d'affichage invalide" })
      .optional(),
    showContact: z
      .boolean({ error: "Option d'affichage invalide" })
      .default(true),
  })
  .transform((value) => resolvePdfSettings(value));

const profileShape = {
  firstName: z
    .string({ error: "Prénom : texte attendu" })
    .trim()
    .max(100, "Prénom : 100 caractères maximum")
    .optional(),
  lastName: z
    .string({ error: "Nom : texte attendu" })
    .trim()
    .max(100, "Nom : 100 caractères maximum")
    .optional(),
  email: z
    .string({ error: "Adresse email invalide" })
    .trim()
    .max(255, "Adresse email : 255 caractères maximum")
    .refine((value) => value === "" || EMAIL_RE.test(value), {
      message: "Adresse email invalide",
    })
    .nullish()
    .transform((value) => (value === "" ? null : value))
    .optional(),
  phone: optionalNullableText(50, "Téléphone"),
  company: optionalNullableText(255, "Entreprise"),
  service: optionalNullableText(255, "Service"),
  position: optionalNullableText(100, "Poste"),
  supervisor: optionalNullableText(255, "Maître de stage"),
  startDate: optionalNullableDate,
  endDate: optionalNullableDate,
  subject: optionalNullableText(255, "Sujet"),
  project: optionalNullableText(255, "Projet"),
  school: optionalNullableText(255, "Établissement"),
  diploma: optionalNullableText(255, "Formation / diplôme"),
  pedagogicalTutor: optionalNullableText(255, "Tuteur pédagogique"),
  weeklyHours: optionalNullableInt("Durée hebdomadaire", 1, 80, " h"),
  targetHours: optionalNullableInt("Objectif d'heures", 1, 5000, " h"),
  remotePolicy: optionalNullableText(500, "Politique de télétravail"),
  pdfSettings: pdfSettingsSchema.nullish().optional(),
};

export const profileSchema = z
  .object(profileShape)
  .superRefine((value, ctx) => {
    if (value.startDate && value.endDate && value.startDate > value.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message:
          "La date de fin doit être postérieure ou égale à la date de début",
      });
    }
  });

/* ------------------------------ Dossier de stage --------------------- */

export const logoKindSchema = z.enum(["company", "school"], {
  error: "Type de logo invalide (company ou school)",
});

export const stageDocumentCategorySchema = z.enum(
  [
    "convention",
    "attestation",
    "livret",
    "rapport",
    "evaluation",
    "checklist",
    "autre",
  ],
  { error: "Catégorie de document invalide" },
);

export const stageDocumentStatusSchema = z.enum(
  ["a_faire", "en_cours", "valide"],
  { error: "Statut de document invalide (a_faire, en_cours ou valide)" },
);

export const stageMilestoneStatusSchema = z.enum(
  ["a_faire", "en_cours", "termine"],
  { error: "Statut de jalon invalide (a_faire, en_cours ou termine)" },
);

export const stageDayKindSchema = z.enum(
  ["presentiel", "teletravail", "absence", "conge", "ferie"],
  { error: "Type de journée invalide" },
);

const stageDocumentShape = {
  name: z
    .string({ error: "Le nom du document est obligatoire" })
    .trim()
    .min(1, "Le nom du document est obligatoire")
    .max(255, "Le nom du document : 255 caractères maximum"),
  category: stageDocumentCategorySchema.default("autre"),
  status: stageDocumentStatusSchema.default("a_faire"),
  dueDate: optionalNullableDate,
  notes: optionalNullableText(5000, "Notes"),
};

export const stageDocumentCreateSchema = z.object(stageDocumentShape);

export const stageDocumentUpdateSchema = z.object({
  name: stageDocumentShape.name.optional(),
  category: stageDocumentCategorySchema.optional(),
  status: stageDocumentStatusSchema.optional(),
  dueDate: optionalNullableDate,
  notes: optionalNullableText(5000, "Notes"),
});

const stageMilestoneShape = {
  title: z
    .string({ error: "Le titre du jalon est obligatoire" })
    .trim()
    .min(1, "Le titre du jalon est obligatoire")
    .max(255, "Le titre du jalon : 255 caractères maximum"),
  description: optionalNullableText(5000, "Description"),
  dueDate: optionalNullableDate,
  status: stageMilestoneStatusSchema.default("a_faire"),
  progress: z
    .number({ error: "Progression : nombre entre 0 et 100" })
    .int("Progression : nombre entier attendu")
    .min(0, "Progression : 0 minimum")
    .max(100, "Progression : 100 maximum")
    .default(0),
};

export const stageMilestoneCreateSchema = z.object(stageMilestoneShape);

export const stageMilestoneUpdateSchema = z.object({
  title: stageMilestoneShape.title.optional(),
  description: optionalNullableText(5000, "Description"),
  dueDate: optionalNullableDate,
  status: stageMilestoneStatusSchema.optional(),
  progress: z
    .number({ error: "Progression : nombre entre 0 et 100" })
    .int("Progression : nombre entier attendu")
    .min(0, "Progression : 0 minimum")
    .max(100, "Progression : 100 maximum")
    .optional(),
});

export const stageDaySchema = z.object({
  dayDate: dateOnlySchema,
  kind: stageDayKindSchema,
  note: optionalNullableText(500, "Note"),
});

const dateRangeQueryShape = {
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
};

const dateRangeRefine = (query: {
  from?: string | undefined;
  to?: string | undefined;
}) => !query.from || !query.to || query.from <= query.to;

export const stageDaysQuerySchema = z
  .object(dateRangeQueryShape)
  .refine(dateRangeRefine, {
    message: "La date de début doit précéder la date de fin",
    path: ["from"],
  });

export const periodQuerySchema = z
  .object(dateRangeQueryShape)
  .refine(dateRangeRefine, {
    message: "La date de début doit précéder la date de fin",
    path: ["from"],
  });

export const monthSchema = z
  .string({ error: "Mois obligatoire au format AAAA-MM" })
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mois attendu au format AAAA-MM");

export const timesheetQuerySchema = z.object({
  month: monthSchema,
});

/* ------------------------------- Modèles ------------------------------- */

export const reportTemplateSchema = z.object({
  name: z
    .string({ error: "Le nom du modèle est obligatoire" })
    .trim()
    .min(1, "Le nom du modèle est obligatoire")
    .max(100, "Le nom du modèle : 100 caractères maximum"),
  tasks: stringListSchema.default([]),
  technologies: stringListSchema.default([]),
});

/* ------------------------------ Sauvegarde ------------------------------ */

const backupAttachmentSchema = z.object({
  id: z
    .string({ error: "Identifiant de pièce jointe invalide" })
    .uuid("Identifiant de pièce jointe invalide")
    .optional(),
  fileName: z
    .string({ error: "Nom de fichier obligatoire" })
    .trim()
    .min(1, "Nom de fichier obligatoire")
    .max(255, "Nom de fichier : 255 caractères maximum"),
  fileType: z
    .string({ error: "Type de fichier invalide" })
    .trim()
    .min(1, "Type de fichier invalide")
    .max(100, "Type de fichier : 100 caractères maximum")
    .default("application/octet-stream"),
  fileSize: z
    .number({ error: "Taille de fichier invalide" })
    .int("Taille de fichier invalide")
    .nonnegative("Taille de fichier invalide"),
  createdAt: z.string({ error: "Date de création invalide" }).optional(),
  contentBase64: z
    .string({ error: "Contenu de fichier invalide" })
    .nullable()
    .optional(),
});

const backupText = z.string({ error: "Texte attendu" }).nullable().optional();

const backupReportSchema = z.object({
  id: z.string({ error: "Identifiant de rapport invalide" }).uuid().optional(),
  reportDate: dateOnlySchema,
  startTime: z
    .string({ error: "Heure invalide" })
    .max(5, "Heure invalide")
    .nullable()
    .optional(),
  endTime: z
    .string({ error: "Heure invalide" })
    .max(5, "Heure invalide")
    .nullable()
    .optional(),
  keyUpdate: backupText,
  summary: backupText,
  tasks: z
    .array(z.string({ error: "Texte attendu" }), {
      error: "Liste de textes attendue",
    })
    .default([]),
  technologies: z
    .array(z.string({ error: "Texte attendu" }), {
      error: "Liste de textes attendue",
    })
    .default([]),
  difficulties: backupText,
  solutions: backupText,
  tomorrowPlan: backupText,
  needsHelp: z.boolean({ error: "Valeur booléenne attendue" }).default(false),
  helpDetails: backupText,
  comments: backupText,
  status: reportStatusSchema.default("brouillon"),
  createdAt: z.string({ error: "Date de création invalide" }).optional(),
  updatedAt: z.string({ error: "Date de mise à jour invalide" }).optional(),
  attachments: z
    .array(backupAttachmentSchema, {
      error: "Liste de pièces jointes invalide",
    })
    .default([]),
});

const backupProfileSchema = z.object({
  id: z.string({ error: "Identifiant de profil invalide" }).uuid().optional(),
  ...profileShape,
  createdAt: z.string({ error: "Date de création invalide" }).optional(),
  updatedAt: z.string({ error: "Date de mise à jour invalide" }).optional(),
});

const backupTemplateSchema = z.object({
  id: z.string({ error: "Identifiant de modèle invalide" }).uuid().optional(),
  ...reportTemplateSchema.shape,
  createdAt: z.string({ error: "Date de création invalide" }).optional(),
  updatedAt: z.string({ error: "Date de mise à jour invalide" }).optional(),
});

const backupLogoFileSchema = z.object({
  fileName: z
    .string({ error: "Nom de fichier de logo obligatoire" })
    .trim()
    .min(1, "Nom de fichier de logo obligatoire")
    .max(255, "Nom de fichier : 255 caractères maximum")
    .default("logo.png"),
  fileType: z
    .string({ error: "Type de fichier de logo invalide" })
    .trim()
    .max(100, "Type de fichier : 100 caractères maximum")
    .default("image/png"),
  contentBase64: z
    .string({ error: "Contenu de logo invalide" })
    .nullable()
    .optional(),
});

const backupStageDocumentSchema = z.object({
  id: z
    .string({ error: "Identifiant de document invalide" })
    .uuid("Identifiant de document invalide")
    .optional(),
  ...stageDocumentShape,
  status: stageDocumentStatusSchema.default("a_faire"),
  category: stageDocumentCategorySchema.default("autre"),
  fileName: z
    .string({ error: "Nom de fichier invalide" })
    .max(255, "Nom de fichier : 255 caractères maximum")
    .nullable()
    .optional(),
  fileType: z
    .string({ error: "Type de fichier invalide" })
    .max(100, "Type de fichier : 100 caractères maximum")
    .nullable()
    .optional(),
  fileSize: z
    .number({ error: "Taille de fichier invalide" })
    .int("Taille de fichier invalide")
    .nonnegative("Taille de fichier invalide")
    .nullable()
    .optional(),
  contentBase64: z
    .string({ error: "Contenu de fichier invalide" })
    .nullable()
    .optional(),
  createdAt: z.string({ error: "Date de création invalide" }).optional(),
  updatedAt: z.string({ error: "Date de mise à jour invalide" }).optional(),
});

const backupStageMilestoneSchema = z.object({
  id: z
    .string({ error: "Identifiant de jalon invalide" })
    .uuid("Identifiant de jalon invalide")
    .optional(),
  ...stageMilestoneShape,
  status: stageMilestoneStatusSchema.default("a_faire"),
  progress: z
    .number({ error: "Progression : nombre entre 0 et 100" })
    .int("Progression : nombre entier attendu")
    .min(0, "Progression : 0 minimum")
    .max(100, "Progression : 100 maximum")
    .default(0),
  createdAt: z.string({ error: "Date de création invalide" }).optional(),
  updatedAt: z.string({ error: "Date de mise à jour invalide" }).optional(),
});

const backupStageDaySchema = z.object({
  id: z
    .string({ error: "Identifiant de journée invalide" })
    .uuid("Identifiant de journée invalide")
    .optional(),
  dayDate: dateOnlySchema,
  kind: stageDayKindSchema,
  note: backupText,
  createdAt: z.string({ error: "Date de création invalide" }).optional(),
  updatedAt: z.string({ error: "Date de mise à jour invalide" }).optional(),
});

export const backupRestoreSchema = z.object({
  application: z.literal("rapMake", {
    error: "Fichier de sauvegarde rapMake invalide",
  }),
  formatVersion: z.union([z.literal(1), z.literal(2), z.literal(3)], {
    error: "Version de sauvegarde non prise en charge",
  }),
  exportedAt: z.string().optional(),
  profile: backupProfileSchema.nullable().optional(),
  logos: z
    .object({
      company: backupLogoFileSchema.nullable().optional(),
      school: backupLogoFileSchema.nullable().optional(),
    })
    .nullable()
    .optional(),
  reports: z
    .array(backupReportSchema, { error: "Liste de rapports invalide" })
    .max(10000, "10 000 rapports maximum")
    .default([]),
  templates: z
    .array(backupTemplateSchema, { error: "Liste de modèles invalide" })
    .max(500, "500 modèles maximum")
    .default([]),
  stageDocuments: z
    .array(backupStageDocumentSchema, {
      error: "Liste de documents de stage invalide",
    })
    .max(1000, "1 000 documents maximum")
    .default([]),
  stageMilestones: z
    .array(backupStageMilestoneSchema, {
      error: "Liste de jalons de stage invalide",
    })
    .max(1000, "1 000 jalons maximum")
    .default([]),
  stageDays: z
    .array(backupStageDaySchema, {
      error: "Liste de journées de stage invalide",
    })
    .max(5000, "5 000 journées maximum")
    .default([]),
});

export type BackupRestorePayload = z.infer<typeof backupRestoreSchema>;
export type ReportCreateInput = z.infer<typeof reportCreateSchema>;
export type ReportUpdateInput = z.infer<typeof reportUpdateSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type ReportTemplateInput = z.infer<typeof reportTemplateSchema>;
export type ReportsQuery = z.infer<typeof reportsQuerySchema>;
export type WeeklyPdfQuery = z.infer<typeof weeklyPdfQuerySchema>;
export type StageDocumentCreateInput = z.infer<
  typeof stageDocumentCreateSchema
>;
export type StageDocumentUpdateInput = z.infer<
  typeof stageDocumentUpdateSchema
>;
export type StageMilestoneCreateInput = z.infer<
  typeof stageMilestoneCreateSchema
>;
export type StageMilestoneUpdateInput = z.infer<
  typeof stageMilestoneUpdateSchema
>;
export type StageDayInput = z.infer<typeof stageDaySchema>;
export type StageDaysQuery = z.infer<typeof stageDaysQuerySchema>;
export type PeriodQuery = z.infer<typeof periodQuerySchema>;
export type TimesheetQuery = z.infer<typeof timesheetQuerySchema>;
export type LogoKind = z.infer<typeof logoKindSchema>;
