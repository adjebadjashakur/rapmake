export const PDF_STYLES = [
  "ifnti",
  "classique",
  "moderne",
  "minimal",
  "academique",
] as const;
export type PdfStyle = (typeof PDF_STYLES)[number];

export const PDF_ALIGNMENTS = ["left", "center", "justify"] as const;
export type PdfAlignment = (typeof PDF_ALIGNMENTS)[number];

export const PDF_LAYOUTS = ["standard", "compact", "editorial"] as const;
export type PdfLayout = (typeof PDF_LAYOUTS)[number];

export const PDF_FONTS = ["helvetica", "times", "courier"] as const;
export type PdfFont = (typeof PDF_FONTS)[number];

export const PDF_COVER_TONES = ["auto", "dark", "light"] as const;
export type PdfCoverTone = (typeof PDF_COVER_TONES)[number];

export const PDF_LOGO_SIZES = ["small", "medium", "large"] as const;
export type PdfLogoSize = (typeof PDF_LOGO_SIZES)[number];

export type PdfSettings = {
  style: PdfStyle;
  accentColor: string;
  secondaryColor: string;
  alignment: PdfAlignment;
  layout: PdfLayout;
  fontFamily: PdfFont;
  coverTone: PdfCoverTone;
  logoSize: PdfLogoSize;
  watermarkText: string;
  footerText: string;
  showCover: boolean;
  showToc: boolean;
  showLogos: boolean;
  showStageInfo: boolean;
  showConfidentiality: boolean;
  showVisa: boolean;
  showFooter: boolean;
  showPageNumbers: boolean;
  showContact: boolean;
};

export const PDF_HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
export const PDF_WATERMARK_MAX_LENGTH = 40;
export const PDF_FOOTER_TEXT_MAX_LENGTH = 90;

export const PDF_STYLE_OPTIONS: {
  value: PdfStyle;
  label: string;
  description: string;
  defaultColor: string;
  defaultSecondaryColor: string;
  defaultFont: PdfFont;
  badge?: string;
}[] = [
  {
    value: "ifnti",
    label: "IFNTI",
    description:
      "Inspiré du logo de l'établissement : bleu, orange, gris et motifs géométriques.",
    defaultColor: "#1870d8",
    defaultSecondaryColor: "#e04018",
    defaultFont: "helvetica",
    badge: "Modèle école",
  },
  {
    value: "classique",
    label: "Classique",
    description:
      "Bandeau bleu marine, cartes claires et mise en page institutionnelle.",
    defaultColor: "#1f3a5f",
    defaultSecondaryColor: "#c2410c",
    defaultFont: "helvetica",
  },
  {
    value: "moderne",
    label: "Moderne",
    description: "Page de garde claire, accents colorés et en-têtes épurés.",
    defaultColor: "#2563eb",
    defaultSecondaryColor: "#0ea5e9",
    defaultFont: "helvetica",
  },
  {
    value: "minimal",
    label: "Minimal",
    description: "Sans fonds de cartes, filets fins et beaucoup de blanc.",
    defaultColor: "#334155",
    defaultSecondaryColor: "#64748b",
    defaultFont: "helvetica",
  },
  {
    value: "academique",
    label: "Académique",
    description:
      "Police à empattements et présentation sobre de type universitaire.",
    defaultColor: "#7f1d1d",
    defaultSecondaryColor: "#b45309",
    defaultFont: "times",
  },
];

export const PDF_STYLE_DEFAULT_COLORS: Record<PdfStyle, string> = {
  classique: "#1f3a5f",
  moderne: "#2563eb",
  minimal: "#334155",
  academique: "#7f1d1d",
  ifnti: "#1870d8",
};

export const PDF_STYLE_DEFAULT_SECONDARY_COLORS: Record<PdfStyle, string> = {
  classique: "#c2410c",
  moderne: "#0ea5e9",
  minimal: "#64748b",
  academique: "#b45309",
  ifnti: "#e04018",
};

export const PDF_STYLE_DEFAULT_FONTS: Record<PdfStyle, PdfFont> = {
  classique: "helvetica",
  moderne: "helvetica",
  minimal: "helvetica",
  academique: "times",
  ifnti: "helvetica",
};

export const PDF_ALIGNMENT_OPTIONS: {
  value: PdfAlignment;
  label: string;
}[] = [
  { value: "left", label: "Gauche" },
  { value: "center", label: "Centré" },
  { value: "justify", label: "Justifié" },
];

export const PDF_LAYOUT_OPTIONS: {
  value: PdfLayout;
  label: string;
  description: string;
}[] = [
  {
    value: "standard",
    label: "Standard",
    description: "Marges et densité équilibrées.",
  },
  {
    value: "compact",
    label: "Compact",
    description: "Plus dense pour réduire le nombre de pages.",
  },
  {
    value: "editorial",
    label: "Éditorial",
    description: "Plus aéré, sans fond de carte.",
  },
];

export const PDF_FONT_OPTIONS: {
  value: PdfFont;
  label: string;
  description: string;
  className: string;
}[] = [
  {
    value: "helvetica",
    label: "Sans serif",
    description: "Moderne et lisible",
    className: "font-sans",
  },
  {
    value: "times",
    label: "Serif",
    description: "Style universitaire",
    className: "font-serif",
  },
  {
    value: "courier",
    label: "Monospace",
    description: "Style technique",
    className: "font-mono",
  },
];

export const PDF_COVER_TONE_OPTIONS: {
  value: PdfCoverTone;
  label: string;
  description: string;
}[] = [
  { value: "auto", label: "Auto", description: "Selon le style" },
  { value: "dark", label: "Foncé", description: "Fond soutenu" },
  { value: "light", label: "Clair", description: "Fond léger" },
];

export const PDF_LOGO_SIZE_OPTIONS: {
  value: PdfLogoSize;
  label: string;
}[] = [
  { value: "small", label: "Petit" },
  { value: "medium", label: "Moyen" },
  { value: "large", label: "Grand" },
];

export const PDF_COLOR_PRESETS: { label: string; color: string }[] = [
  { label: "Bleu IFNTI", color: "#1870d8" },
  { label: "Bleu marine", color: "#1f3a5f" },
  { label: "Bleu roi", color: "#2563eb" },
  { label: "Vert émeraude", color: "#047857" },
  { label: "Bordeaux", color: "#7f1d1d" },
  { label: "Violet", color: "#6d28d9" },
  { label: "Orange IFNTI", color: "#e04018" },
  { label: "Ardoise", color: "#334155" },
  { label: "Noir graphite", color: "#111827" },
];

export const PDF_SECONDARY_COLOR_PRESETS: { label: string; color: string }[] = [
  { label: "Orange IFNTI", color: "#e04018" },
  { label: "Orange cuivré", color: "#c2410c" },
  { label: "Ambre", color: "#d97706" },
  { label: "Bleu ciel", color: "#0ea5e9" },
  { label: "Vert", color: "#059669" },
  { label: "Bordeaux", color: "#b91c1c" },
  { label: "Gris IFNTI", color: "#889090" },
  { label: "Ardoise", color: "#64748b" },
  { label: "Noir", color: "#111827" },
];

export const PDF_VISIBILITY_OPTIONS: {
  key:
    | "showCover"
    | "showToc"
    | "showLogos"
    | "showStageInfo"
    | "showContact"
    | "showConfidentiality"
    | "showVisa"
    | "showFooter"
    | "showPageNumbers";
  label: string;
  description: string;
}[] = [
  {
    key: "showCover",
    label: "Page de garde",
    description: "Page dédiée avec titre, période et informations du stage.",
  },
  {
    key: "showToc",
    label: "Sommaire",
    description:
      "Sommaire paginé pour les rapports journaliers, hebdomadaires et le bilan.",
  },
  {
    key: "showLogos",
    label: "Logos",
    description:
      "Logos de l'établissement et de l'entreprise sur la garde et les en-têtes.",
  },
  {
    key: "showStageInfo",
    label: "Informations du stage",
    description:
      "Encadré récapitulatif du profil (entreprise, école, tuteur, période…).",
  },
  {
    key: "showContact",
    label: "Coordonnées",
    description:
      "Ajoute l'e-mail et le téléphone du stagiaire dans les informations.",
  },
  {
    key: "showConfidentiality",
    label: "Mention de confidentialité",
    description:
      "Encadré sur la page de garde et mention dans le pied de page.",
  },
  {
    key: "showVisa",
    label: "Visas et signatures",
    description:
      "Cases de visa pour le stagiaire, le maître de stage et le tuteur ; les signatures électroniques incluses y sont apposées.",
  },
  {
    key: "showFooter",
    label: "Pied de page",
    description: "Ligne de pied de page et nom de l'auteur.",
  },
  {
    key: "showPageNumbers",
    label: "Numéros de page",
    description: "Affiche la numérotation « Page X / Y » en bas à droite.",
  },
];

export const DEFAULT_PDF_SETTINGS: PdfSettings = {
  style: "classique",
  accentColor: PDF_STYLE_DEFAULT_COLORS.classique,
  secondaryColor: PDF_STYLE_DEFAULT_SECONDARY_COLORS.classique,
  alignment: "left",
  layout: "standard",
  fontFamily: PDF_STYLE_DEFAULT_FONTS.classique,
  coverTone: "auto",
  logoSize: "medium",
  watermarkText: "",
  footerText: "",
  showCover: true,
  showToc: true,
  showLogos: true,
  showStageInfo: true,
  showConfidentiality: true,
  showVisa: true,
  showFooter: true,
  showPageNumbers: true,
  showContact: true,
};

function isOneOf<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && values.includes(value as T);
}

export type PdfSettingsInput = {
  [K in keyof PdfSettings]?: PdfSettings[K] | undefined;
};

/** Complète des réglages absents ou invalides avec les valeurs par défaut. */
export function resolvePdfSettings(
  value?: PdfSettingsInput | null,
): PdfSettings {
  const style = isOneOf(PDF_STYLES, value?.style)
    ? value.style
    : DEFAULT_PDF_SETTINGS.style;
  const accentColor =
    typeof value?.accentColor === "string" &&
    PDF_HEX_COLOR_RE.test(value.accentColor)
      ? value.accentColor.toLowerCase()
      : PDF_STYLE_DEFAULT_COLORS[style];
  const secondaryColor =
    typeof value?.secondaryColor === "string" &&
    PDF_HEX_COLOR_RE.test(value.secondaryColor)
      ? value.secondaryColor.toLowerCase()
      : PDF_STYLE_DEFAULT_SECONDARY_COLORS[style];
  const alignment = isOneOf(PDF_ALIGNMENTS, value?.alignment)
    ? value.alignment
    : DEFAULT_PDF_SETTINGS.alignment;
  const layout = isOneOf(PDF_LAYOUTS, value?.layout)
    ? value.layout
    : DEFAULT_PDF_SETTINGS.layout;
  const fontFamily = isOneOf(PDF_FONTS, value?.fontFamily)
    ? value.fontFamily
    : PDF_STYLE_DEFAULT_FONTS[style];
  const coverTone = isOneOf(PDF_COVER_TONES, value?.coverTone)
    ? value.coverTone
    : DEFAULT_PDF_SETTINGS.coverTone;
  const logoSize = isOneOf(PDF_LOGO_SIZES, value?.logoSize)
    ? value.logoSize
    : DEFAULT_PDF_SETTINGS.logoSize;
  const watermarkText =
    typeof value?.watermarkText === "string"
      ? value.watermarkText.trim().slice(0, PDF_WATERMARK_MAX_LENGTH)
      : "";
  const footerText =
    typeof value?.footerText === "string"
      ? value.footerText.trim().slice(0, PDF_FOOTER_TEXT_MAX_LENGTH)
      : "";
  const showFooter = value?.showFooter ?? DEFAULT_PDF_SETTINGS.showFooter;
  const showPageNumbers =
    value?.showPageNumbers ?? (value?.showFooter === false ? false : true);

  return {
    style,
    accentColor,
    secondaryColor,
    alignment,
    layout,
    fontFamily,
    coverTone,
    logoSize,
    watermarkText,
    footerText,
    showCover: value?.showCover ?? DEFAULT_PDF_SETTINGS.showCover,
    showToc: value?.showToc ?? DEFAULT_PDF_SETTINGS.showToc,
    showLogos: value?.showLogos ?? DEFAULT_PDF_SETTINGS.showLogos,
    showStageInfo: value?.showStageInfo ?? DEFAULT_PDF_SETTINGS.showStageInfo,
    showConfidentiality:
      value?.showConfidentiality ?? DEFAULT_PDF_SETTINGS.showConfidentiality,
    showVisa: value?.showVisa ?? DEFAULT_PDF_SETTINGS.showVisa,
    showFooter,
    showPageNumbers,
    showContact: value?.showContact ?? DEFAULT_PDF_SETTINGS.showContact,
  };
}

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const valid = PDF_HEX_COLOR_RE.test(hex) ? hex : "#1f3a5f";
  const value = Number.parseInt(valid.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b]
    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function mixHex(from: string, to: string, amount: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  const ratio = Math.min(1, Math.max(0, amount));
  return rgbToHex([
    a[0] + (b[0] - a[0]) * ratio,
    a[1] + (b[1] - a[1]) * ratio,
    a[2] + (b[2] - a[2]) * ratio,
  ]);
}

function luminance(hex: string): number {
  const channels = hexToRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (
    0.2126 * (channels[0] ?? 0) +
    0.7152 * (channels[1] ?? 0) +
    0.0722 * (channels[2] ?? 0)
  );
}

/** Assombrit une couleur jusqu'à garantir un contraste suffisant avec le blanc. */
export function ensureDarkHex(hex: string, maxLuminance = 0.16): string {
  const base = PDF_HEX_COLOR_RE.test(hex) ? hex : "#1f3a5f";
  let result = base;
  let amount = 0;
  while (luminance(result) > maxLuminance && amount < 1) {
    amount += 0.05;
    result = mixHex(base, "#000000", amount);
  }
  return result;
}
