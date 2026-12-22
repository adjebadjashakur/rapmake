export type Rgb = [number, number, number];

export const PDF_STYLES = [
  "classique",
  "moderne",
  "minimal",
  "academique",
  "ifnti",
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

export function hexToRgb(hex: string): Rgb {
  if (!PDF_HEX_COLOR_RE.test(hex)) {
    return hexToRgb(DEFAULT_PDF_SETTINGS.accentColor);
  }
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Interpole `from` vers `to` : 0 = from, 1 = to. */
export function mixRgb(from: Rgb, to: Rgb, amount: number): Rgb {
  const ratio = Math.min(1, Math.max(0, amount));
  return [
    Math.round(from[0] + (to[0] - from[0]) * ratio),
    Math.round(from[1] + (to[1] - from[1]) * ratio),
    Math.round(from[2] + (to[2] - from[2]) * ratio),
  ];
}

function luminance(color: Rgb): number {
  const channels = color.map((channel) => {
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
export function ensureDark(color: Rgb, maxLuminance = 0.2): Rgb {
  let result = color;
  let amount = 0;
  while (luminance(result) > maxLuminance && amount < 1) {
    amount += 0.05;
    result = mixRgb(color, [0, 0, 0], amount);
  }
  return result;
}

export type PdfPalette = {
  primary: Rgb;
  accent: Rgb;
  secondary: Rgb;
  text: Rgb;
  grey: Rgb;
  cardBg: Rgb;
  line: Rgb;
  headerSub: Rgb;
};

export function buildPalette(settings: PdfSettings): PdfPalette {
  const accent = hexToRgb(settings.accentColor);
  const primary = ensureDark(accent, 0.16);
  const white: Rgb = [255, 255, 255];
  return {
    primary,
    accent,
    secondary: hexToRgb(settings.secondaryColor),
    text: [34, 43, 56],
    grey: [107, 117, 133],
    cardBg: mixRgb(accent, white, 0.93),
    line: mixRgb(accent, white, 0.78),
    headerSub: mixRgb(accent, white, 0.72),
  };
}
