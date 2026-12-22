import { jsPDF } from "jspdf";
import { getFileBuffer } from "../storage/fileStorage";
import type {
  Report,
  Profile,
  Attachment,
  StageDocument,
  StageMilestone,
} from "../db/schema";
import { formatHours, totalHoursFromReports, type Timesheet } from "./stage";
import {
  buildPalette,
  mixRgb,
  resolvePdfSettings,
  type PdfAlignment,
  type PdfSettings,
  type PdfStyle,
  type Rgb,
} from "./pdfTheme";

// Style courant du rendu. Les rendus PDF sont synchrones : ces variables sont
// réinitialisées au début de chaque document par `applyRenderSettings`.
let NAVY: Rgb = [27, 42, 65];
let ACCENT: Rgb = [47, 75, 124];
let SECONDARY: Rgb = [194, 65, 12];
let TEXT: Rgb = [34, 43, 56];
let GREY: Rgb = [107, 117, 133];
let CARD_BG: Rgb = [245, 247, 250];
let LINE: Rgb = [203, 210, 220];
let HEADER_SUB: Rgb = [201, 211, 227];
let FONT = "helvetica";
let STYLE: PdfStyle = "classique";
let ALIGNMENT: PdfAlignment = "left";
let COVER_VARIANT: "solid" | "modern" | "minimal" | "ifnti" = "solid";
let SETTINGS: PdfSettings = resolvePdfSettings(null);
let LINE_HEIGHT = 1.5;
let BODY_FONT = 10;
let CARD_FILLED = true;
let CARD_LEFT_BAR = true;
let CARD_CONTENT_OFFSET = 13;
let CARD_BOTTOM_PAD = 4;
let CARD_PAD_X = 5.5;
let CARD_LABEL_Y = 7;
let CARD_RULE_Y = 10;
let CARD_LABEL_FONT = 8;
let INFO_ROW_PITCH = 9;
let TABLE_HEADER_H = 8;
let TABLE_ROW_H = 7.2;
let TABLE_FONT = 8;

const PW = 210;
const PH = 297;
let M = 12;
let G = 3.5;
let IW = PW - 2 * M;
let COVER_H = 98;
let CONTENT_HEADER_H = 17;
let CONTENT_TOP = M + CONTENT_HEADER_H + G;
let BOTTOM = PH - M - 3;
const PT = 0.3528;

function applyRenderSettings(settings: PdfSettings): void {
  SETTINGS = settings;
  STYLE = settings.style;
  ALIGNMENT = settings.alignment;
  FONT = settings.fontFamily;
  const palette = buildPalette(settings);
  NAVY = palette.primary;
  ACCENT = palette.accent;
  SECONDARY = palette.secondary;
  TEXT = palette.text;
  GREY = palette.grey;
  CARD_BG = palette.cardBg;
  LINE = palette.line;
  HEADER_SUB = palette.headerSub;

  if (settings.layout === "compact") {
    M = 10;
    G = 2.5;
    COVER_H = 82;
    CONTENT_HEADER_H = 14;
    LINE_HEIGHT = 1.38;
    BODY_FONT = 9.3;
    CARD_FILLED = true;
    CARD_LEFT_BAR = true;
    CARD_CONTENT_OFFSET = 10.5;
    CARD_BOTTOM_PAD = 3;
    CARD_PAD_X = 4.5;
    CARD_LABEL_Y = 5.6;
    CARD_RULE_Y = 8;
    CARD_LABEL_FONT = 7.2;
    INFO_ROW_PITCH = 7.8;
    TABLE_HEADER_H = 7;
    TABLE_ROW_H = 6.2;
    TABLE_FONT = 7.2;
  } else if (settings.layout === "editorial") {
    M = 14;
    G = 4.5;
    COVER_H = 88;
    CONTENT_HEADER_H = 15;
    LINE_HEIGHT = 1.62;
    BODY_FONT = 10.2;
    CARD_FILLED = false;
    CARD_LEFT_BAR = false;
    CARD_CONTENT_OFFSET = 10.5;
    CARD_BOTTOM_PAD = 4;
    CARD_PAD_X = 0.5;
    CARD_LABEL_Y = 4.2;
    CARD_RULE_Y = 7.2;
    CARD_LABEL_FONT = 8.2;
    INFO_ROW_PITCH = 9.5;
    TABLE_HEADER_H = 8.5;
    TABLE_ROW_H = 7.6;
    TABLE_FONT = 8.4;
  } else {
    M = 12;
    G = 3.5;
    COVER_H = 98;
    CONTENT_HEADER_H = 17;
    LINE_HEIGHT = 1.5;
    BODY_FONT = 10;
    CARD_FILLED = true;
    CARD_LEFT_BAR = true;
    CARD_CONTENT_OFFSET = 13;
    CARD_BOTTOM_PAD = 4;
    CARD_PAD_X = 5.5;
    CARD_LABEL_Y = 7;
    CARD_RULE_Y = 10;
    CARD_LABEL_FONT = 8;
    INFO_ROW_PITCH = 9;
    TABLE_HEADER_H = 8;
    TABLE_ROW_H = 7.2;
    TABLE_FONT = 8;
  }

  if (settings.style === "ifnti") {
    COVER_VARIANT = "ifnti";
  } else if (settings.coverTone === "dark") {
    COVER_VARIANT = "solid";
  } else if (settings.coverTone === "light") {
    COVER_VARIANT = "modern";
  } else {
    COVER_VARIANT =
      settings.style === "moderne"
        ? "modern"
        : settings.style === "minimal"
          ? "minimal"
          : "solid";
  }
  if (settings.style === "minimal") {
    CARD_FILLED = false;
    CARD_LEFT_BAR = false;
  }
  if (settings.style === "ifnti") {
    CARD_LEFT_BAR = true;
  }

  IW = PW - 2 * M;
  CONTENT_TOP = M + CONTENT_HEADER_H + G;
  BOTTOM = PH - M - 3;
}

const DOCUMENT_CATEGORY_LABEL: Record<string, string> = {
  convention: "Convention de stage",
  attestation: "Attestation",
  livret: "Livret d'évaluation",
  rapport: "Rapport de stage",
  evaluation: "Évaluation",
  checklist: "Check-list de fin de stage",
  autre: "Autre",
};

const DOCUMENT_STATUS_LABEL: Record<string, string> = {
  a_faire: "À faire",
  en_cours: "En cours",
  valide: "Validé",
};

const MILESTONE_STATUS_LABEL: Record<string, string> = {
  a_faire: "À faire",
  en_cours: "En cours",
  termine: "Terminé",
};

function clean(s?: string | null): string {
  return (s ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\u2026/g, "...")
    .trim();
}

function cap(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function fmtLong(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function fmtShort(d: Date | string): string {
  const date = typeof d === "string" ? new Date(`${d}T00:00:00`) : d;
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function fullName(p?: Profile | null): string {
  return [p?.firstName, p?.lastName].filter(Boolean).join(" ");
}

function getAuthor(profile?: Profile | null): string {
  return fullName(profile) || "rapMake";
}

function wrapText(doc: jsPDF, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let wd = word;
      while (doc.getTextWidth(wd) > maxW) {
        if (line) {
          out.push(line);
          line = "";
        }
        let n = wd.length;
        while (n > 1 && doc.getTextWidth(wd.slice(0, n)) > maxW) n--;
        out.push(wd.slice(0, n));
        wd = wd.slice(n);
      }
      const test = line ? `${line} ${wd}` : wd;
      if (doc.getTextWidth(test) <= maxW) line = test;
      else {
        out.push(line);
        line = wd;
      }
    }
    out.push(line);
  }
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}

function fitText(doc: jsPDF, text: string, maxW: number): string {
  const value = clean(text);
  if (doc.getTextWidth(value) <= maxW) return value;
  let t = value;
  while (t.length > 1 && doc.getTextWidth(`${t}...`) > maxW) {
    t = t.slice(0, -1);
  }
  return `${t}...`;
}

type Item = {
  text: string;
  bullet?: boolean;
  bold?: boolean;
  grey?: boolean;
  gapBefore?: number;
};
type Row = {
  t: string;
  bullet: boolean;
  bold: boolean;
  grey: boolean;
  off: number;
  lastInParagraph: boolean;
};
type Box = { x: number; y: number; w: number; h: number };

function layoutRows(
  doc: jsPDF,
  items: Item[],
  w: number,
  fs: number,
): { rows: Row[]; height: number; lh: number } {
  const lh = fs * PT * LINE_HEIGHT;
  const rows: Row[] = [];
  let off = 0;
  items.forEach((it, idx) => {
    doc.setFont(FONT, it.bold ? "bold" : "normal");
    doc.setFontSize(fs);
    const indent = it.bullet ? 5 : 0;
    const lines = wrapText(doc, it.text, w - indent);
    if (idx > 0) off += it.gapBefore ?? (it.bullet ? 1.2 : 1.5);
    lines.forEach((t, i) => {
      rows.push({
        t,
        bullet: !!it.bullet && i === 0,
        bold: !!it.bold,
        grey: !!it.grey,
        off,
        lastInParagraph: i === lines.length - 1,
      });
      off += lh;
    });
  });
  return { rows, height: off, lh };
}

function drawAlignedLine(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  width: number,
  align: PdfAlignment,
  isLast: boolean,
): number {
  if (align === "center") {
    doc.text(text, x + width / 2, y, { align: "center" });
    return x + (width - doc.getTextWidth(text)) / 2;
  }
  if (align === "justify" && !isLast) {
    const words = text.split(" ").filter(Boolean);
    if (words.length > 1) {
      const textWidth = doc.getTextWidth(text);
      const extra = (width - textWidth) / (words.length - 1);
      if (extra > -0.5) {
        const spaceWidth = doc.getTextWidth(" ");
        let cursor = x;
        for (const word of words) {
          doc.text(word, cursor, y);
          cursor += doc.getTextWidth(word) + spaceWidth + Math.max(0, extra);
        }
        return x;
      }
    }
  }
  doc.text(text, x, y);
  return x;
}

function drawRows(
  doc: jsPDF,
  rows: Row[],
  x: number,
  y: number,
  fs: number,
  bulletIndent: boolean,
  width: number,
) {
  const indent = bulletIndent ? 5 : 0;
  rows.forEach((r) => {
    const base = y + r.off + fs * PT;
    doc.setFont(FONT, r.bold ? "bold" : "normal");
    doc.setFontSize(fs);
    doc.setTextColor(...(r.grey ? GREY : TEXT));
    const lineX = drawAlignedLine(
      doc,
      r.t,
      x + indent,
      base,
      width - indent,
      ALIGNMENT,
      r.lastInParagraph,
    );
    if (r.bullet) {
      const bulletX =
        ALIGNMENT === "center" ? Math.max(x + 1.2, lineX - 3) : x + 1.2;
      doc.setFillColor(...ACCENT);
      doc.circle(bulletX, base - fs * PT * 0.35, 0.8, "F");
    }
  });
}

function card(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
): Box {
  doc.setFillColor(...CARD_BG);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.28);
  doc.rect(x, y, w, h, CARD_FILLED ? "FD" : "D");
  if (CARD_LEFT_BAR) {
    doc.setFillColor(...(STYLE === "ifnti" ? SECONDARY : ACCENT));
    doc.rect(x, y, STYLE === "ifnti" ? 1.4 : 1, h, "F");
  }
  doc.setFont(FONT, "bold");
  doc.setFontSize(CARD_LABEL_FONT);
  doc.setTextColor(...GREY);
  doc.text(label.toUpperCase(), x + CARD_PAD_X, y + CARD_LABEL_Y, {
    charSpace: 0.3,
  });
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.2);
  doc.line(
    x + CARD_PAD_X,
    y + CARD_RULE_Y,
    x + w - CARD_PAD_X,
    y + CARD_RULE_Y,
  );
  return {
    x: x + CARD_PAD_X,
    y: y + CARD_CONTENT_OFFSET,
    w: w - 2 * CARD_PAD_X,
    h: h - CARD_CONTENT_OFFSET - CARD_BOTTOM_PAD,
  };
}

function fitItems(doc: jsPDF, items: Item[], box: Box) {
  if (!items.length) {
    doc.setFont(FONT, "italic");
    doc.setFontSize(9.5);
    doc.setTextColor(...GREY);
    const text = "Non renseigné";
    if (ALIGNMENT === "center") {
      doc.text(text, box.x + box.w / 2, box.y + 9.5 * PT, {
        align: "center",
      });
    } else if (ALIGNMENT === "justify") {
      doc.text(doc.splitTextToSize(text, box.w), box.x, box.y + 9.5 * PT, {
        align: "justify",
        maxWidth: box.w,
      });
    } else {
      doc.text(text, box.x, box.y + 9.5 * PT);
    }
    return;
  }
  const hasBullet = items.some((i) => i.bullet);
  let fs = BODY_FONT + 0.5;
  let res = layoutRows(doc, items, box.w, fs);
  while (res.height > box.h && fs > BODY_FONT - 1.5) {
    fs -= 0.5;
    res = layoutRows(doc, items, box.w, fs);
  }
  if (res.height > box.h) {
    const keep = res.rows.filter((r) => r.off + res.lh <= box.h);
    const last = keep[keep.length - 1];
    if (last) {
      doc.setFont(FONT, last.bold ? "bold" : "normal");
      doc.setFontSize(fs);
      let t = last.t;
      while (
        t.length > 1 &&
        doc.getTextWidth(`${t}...`) > box.w - (hasBullet ? 5 : 0)
      )
        t = t.slice(0, -1);
      last.t = `${t}...`;
    }
    res = { ...res, rows: keep };
  }
  drawRows(doc, res.rows, box.x, box.y, fs, hasBullet, box.w);
}

function paraItems(text?: string | null): Item[] {
  const t = clean(text);
  return t ? [{ text: t }] : [];
}

function bulletItems(list: unknown): Item[] {
  const values = Array.isArray(list) ? list : [];
  return values
    .map((t) => clean(typeof t === "string" ? t : String(t ?? "")))
    .filter(Boolean)
    .map((text) => ({ text, bullet: true }));
}

function drawInfoGrid(
  doc: jsPDF,
  pairs: [string, string][],
  box: Box,
  rowPitch = INFO_ROW_PITCH,
  cols = 3,
) {
  const cw = box.w / cols;
  pairs.forEach(([k, v], i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = box.x + col * cw;
    const y = box.y + row * rowPitch;
    doc.setFont(FONT, "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...GREY);
    doc.text(k.toUpperCase(), x, y + 1.5, { charSpace: 0.2 });
    doc.setFont(FONT, "bold");
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text(fitText(doc, v, cw - 4), x, y + 6);
  });
}

function contactLine(p?: Profile | null): string {
  return [p?.email, p?.phone]
    .map((value) => clean(value))
    .filter(Boolean)
    .join(" · ");
}

function profileRows(p?: Profile | null): [string, string][] {
  if (!SETTINGS.showStageInfo) return [];
  const rows: [string, string][] = [
    ["Stagiaire", fullName(p)],
    ["Entreprise", p?.company ?? ""],
    ["Service", p?.service ?? ""],
    ["Maître de stage", p?.supervisor ?? ""],
    ["Établissement", p?.school ?? ""],
    ["Formation", p?.diploma ?? ""],
    ["Tuteur pédagogique", p?.pedagogicalTutor ?? ""],
    ["Projet", p?.project ?? ""],
    [
      "Période de stage",
      p?.startDate && p?.endDate
        ? `${fmtShort(p.startDate)} - ${fmtShort(p.endDate)}`
        : "",
    ],
  ];
  if (SETTINGS.showContact) {
    const contact = contactLine(p);
    if (contact) rows.push(["Contact", contact]);
  }
  return rows;
}

/* ----------------------------- Contexte PDF ----------------------------- */

type LogoBuffer = { buffer: Buffer };

type PdfContext = {
  profile: Profile | null;
  author: string;
  logos: { company: LogoBuffer | null; school: LogoBuffer | null };
};

function makeContext(profile?: Profile | null): PdfContext {
  const load = (path?: string | null): LogoBuffer | null => {
    if (!path) return null;
    try {
      const buffer = getFileBuffer(path);
      return buffer ? { buffer } : null;
    } catch {
      return null;
    }
  };
  return {
    profile: profile ?? null,
    author: getAuthor(profile),
    logos: {
      company: SETTINGS.showLogos ? load(profile?.companyLogo) : null,
      school: SETTINGS.showLogos ? load(profile?.schoolLogo) : null,
    },
  };
}

function drawLogo(
  doc: jsPDF,
  logo: LogoBuffer,
  box: { x: number; y: number; w: number; h: number },
): boolean {
  try {
    const props = doc.getImageProperties(logo.buffer);
    if (!props.width || !props.height) return false;
    const scale = Math.min(box.w / props.width, box.h / props.height);
    const w = props.width * scale;
    const h = props.height * scale;
    doc.addImage(
      logo.buffer,
      props.fileType,
      box.x + (box.w - w) / 2,
      box.y + (box.h - h) / 2,
      w,
      h,
    );
    return true;
  } catch {
    return false;
  }
}

function drawBrandChip(
  doc: jsPDF,
  logo: LogoBuffer | null,
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  onDark = true,
): void {
  const text = clean(label);
  if (!logo && !text) return;
  doc.setFillColor(255, 255, 255);
  if (onDark) {
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "F");
  } else {
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "FD");
  }
  if (logo) {
    if (drawLogo(doc, logo, { x: x + 2.5, y: y + 2.5, w: w - 5, h: h - 5 })) {
      return;
    }
  }
  doc.setTextColor(...NAVY);
  doc.setFont(FONT, "bold");
  doc.setFontSize(text.length > 22 ? 6.5 : 8);
  const lines = wrapText(doc, text, w - 4).slice(0, 2);
  const totalH = lines.length * 3.4;
  lines.forEach((line, index) => {
    doc.text(
      fitText(doc, line, w - 4),
      x + w / 2,
      y + h / 2 - totalH / 2 + 2.7 + index * 3.4,
      { align: "center" },
    );
  });
}

function coverPairs(
  profile: Profile | null,
  extra: [string, string][] = [],
): [string, string][] {
  if (!SETTINGS.showStageInfo) return [];
  const pairs: [string, string][] = [
    ["Stagiaire", fullName(profile)],
    ["Formation / diplôme", profile?.diploma ?? ""],
    ["Établissement", profile?.school ?? ""],
    ["Entreprise", profile?.company ?? ""],
    [
      "Service / poste",
      [profile?.service, profile?.position].filter(Boolean).join(" · "),
    ],
    ["Maître de stage", profile?.supervisor ?? ""],
    ["Tuteur pédagogique", profile?.pedagogicalTutor ?? ""],
    [
      "Période de stage",
      profile?.startDate && profile?.endDate
        ? `du ${fmtShort(profile.startDate)} au ${fmtShort(profile.endDate)}`
        : "",
    ],
    [
      "Volume horaire",
      profile?.weeklyHours ? `${profile.weeklyHours} h par semaine` : "",
    ],
    [
      "Objectif d'heures",
      profile?.targetHours ? formatHours(profile.targetHours) : "",
    ],
    ["Sujet du stage", profile?.subject ?? ""],
    ["Projet", profile?.project ?? ""],
    ...(SETTINGS.showContact
      ? ([["Contact", contactLine(profile)]] as [string, string][])
      : []),
    ...extra,
  ];
  return pairs.filter(([, value]) => clean(value));
}

type CoverOptions = {
  title: string;
  subtitle: string;
  badge: string;
  extraLine?: string | undefined;
  extraPairs?: [string, string][] | undefined;
};

const IFNTI_GREY: Rgb = [137, 146, 152];

function coverLogoDims(): { w: number; h: number } {
  if (SETTINGS.logoSize === "large") return { w: 54, h: 26 };
  if (SETTINGS.logoSize === "small") return { w: 34, h: 16 };
  return { w: 42, h: 20 };
}

function ifntiCoverLogoDims(): { w: number; h: number } {
  if (SETTINGS.logoSize === "large") return { w: 54, h: 30 };
  if (SETTINGS.logoSize === "small") return { w: 34, h: 19 };
  return { w: 44, h: 24 };
}

function drawIfntiCover(doc: jsPDF, ctx: PdfContext, options: CoverOptions) {
  const dark = SETTINGS.coverTone === "dark";
  const bandY = COVER_H * 0.58;
  const bandH = COVER_H - bandY;

  if (dark) {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, PW, COVER_H, "F");
  }
  // Motif géométrique inspiré du logo de l'IFNTI : gris, orange et bleu.
  doc.setFillColor(...IFNTI_GREY);
  doc.triangle(0, 0, 82, 0, 0, 54, "F");
  doc.setFillColor(...SECONDARY);
  doc.triangle(PW, 0, PW - 74, 0, PW, 56, "F");
  doc.setFillColor(...SECONDARY);
  doc.rect(0, bandY - 1.6, PW, 1.6, "F");
  doc.setFillColor(...ACCENT);
  doc.rect(0, bandY, PW, bandH, "F");
  doc.triangle(0, bandY, 0, bandY - 14, 60, bandY, "F");
  doc.triangle(PW, bandY, PW, bandY - 12, PW - 46, bandY, "F");

  const dims = ifntiCoverLogoDims();
  const logoY = Math.max(8.5, bandY * 0.34 - dims.h / 2);
  drawBrandChip(
    doc,
    ctx.logos.school,
    ctx.profile?.school ?? "",
    PW / 2 - dims.w / 2,
    logoY,
    dims.w,
    dims.h,
    dark,
  );
  drawBrandChip(
    doc,
    ctx.logos.company,
    ctx.profile?.company ?? "",
    PW - M - 34,
    9,
    34,
    16,
    dark,
  );

  doc.setFont(FONT, "bold");
  doc.setFontSize(7.2);
  const badge = options.badge.toUpperCase();
  const badgeW = Math.min(IW - 24, doc.getTextWidth(badge) + 10);
  const chipY = bandY + bandH * 0.08;
  doc.setFillColor(...SECONDARY);
  doc.roundedRect(PW / 2 - badgeW / 2, chipY, badgeW, 5.6, 1.6, 1.6, "F");
  doc.setTextColor(255, 255, 255);
  doc.text(badge, PW / 2, chipY + 3.8, {
    align: "center",
    charSpace: 0.8,
  });

  const titleY = bandY + bandH * 0.56;
  const subtitleY = bandY + bandH * 0.76;
  const extraY = bandY + bandH * 0.9;
  doc.setFont(FONT, "bold");
  doc.setFontSize(options.title.length > 24 ? 21 : 27);
  doc.setTextColor(255, 255, 255);
  doc.text(fitText(doc, options.title, IW - 18), PW / 2, titleY, {
    align: "center",
  });
  doc.setFont(FONT, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(224, 242, 254);
  doc.text(fitText(doc, options.subtitle, IW - 20), PW / 2, subtitleY, {
    align: "center",
  });
  if (options.extraLine) {
    doc.setFontSize(8.2);
    doc.text(fitText(doc, options.extraLine, IW - 20), PW / 2, extraY, {
      align: "center",
    });
  }
}

function drawCoverDetails(doc: jsPDF, ctx: PdfContext, options: CoverOptions) {
  const pairs = coverPairs(ctx.profile, options.extraPairs);
  const startY = COVER_H + 12;
  const cols = 2;
  const rows = Math.max(1, Math.ceil(Math.max(1, pairs.length) / cols));
  const rowPitch = INFO_ROW_PITCH + 2.5;
  const boxH = CARD_CONTENT_OFFSET + rows * rowPitch + CARD_BOTTOM_PAD + 1;
  if (SETTINGS.showStageInfo) {
    const box = card(doc, M, startY, IW, boxH, "Informations du stage");
    if (pairs.length) {
      drawInfoGrid(doc, pairs, box, rowPitch, cols);
    } else {
      doc.setFont(FONT, "italic");
      doc.setFontSize(9.5);
      doc.setTextColor(...GREY);
      doc.text(
        "Complétez votre profil dans les paramètres pour enrichir ce document.",
        box.x,
        box.y + 4,
      );
    }
  }

  if (SETTINGS.showConfidentiality) {
    const noteH = CARD_CONTENT_OFFSET + CARD_BOTTOM_PAD + 17;
    const noteY = SETTINGS.showStageInfo
      ? Math.min(PH - 52, startY + boxH + 12)
      : PH - 52;
    const noteBox = card(
      doc,
      M,
      noteY,
      IW,
      noteH,
      "Mention de confidentialité",
    );
    fitItems(
      doc,
      [
        {
          text: `Ce document contient des informations relatives au stage de ${fullName(ctx.profile) || "l'utilisateur"}. Il est destiné exclusivement à l'établissement de formation et à l'entreprise d'accueil.`,
        },
        {
          text: " .",
          grey: true,
        },
      ],
      noteBox,
    );
  }
}

function drawCover(doc: jsPDF, ctx: PdfContext, options: CoverOptions) {
  if (COVER_VARIANT === "ifnti") {
    drawIfntiCover(doc, ctx, options);
    drawCoverDetails(doc, ctx, options);
    return;
  }

  const onDark = COVER_VARIANT === "solid";
  if (COVER_VARIANT === "solid") {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, PW, COVER_H, "F");
    doc.setFillColor(...ACCENT);
    doc.rect(0, COVER_H, PW, 2.4, "F");
    doc.setFillColor(...SECONDARY);
    doc.rect(0, COVER_H, 46, 2.4, "F");
  } else if (COVER_VARIANT === "modern") {
    doc.setFillColor(...CARD_BG);
    doc.rect(0, 0, PW, COVER_H, "F");
    doc.setFillColor(...ACCENT);
    doc.rect(0, 0, 6, COVER_H, "F");
    doc.setFillColor(...SECONDARY);
    doc.rect(0, COVER_H - 14, 6, 14, "F");
    doc.setFillColor(...NAVY);
    doc.rect(0, COVER_H - 2.4, PW, 2.4, "F");
  } else {
    doc.setDrawColor(...ACCENT);
    doc.setLineWidth(0.8);
    doc.line(M, COVER_H - 4, PW - M, COVER_H - 4);
    doc.setDrawColor(...SECONDARY);
    doc.setLineWidth(1.1);
    doc.line(M, COVER_H - 4, M + 32, COVER_H - 4);
  }

  const logoDims = coverLogoDims();
  drawBrandChip(
    doc,
    ctx.logos.school,
    ctx.profile?.school ?? "",
    M + 2,
    M + 2,
    logoDims.w,
    logoDims.h,
    onDark,
  );
  drawBrandChip(
    doc,
    ctx.logos.company,
    ctx.profile?.company ?? "",
    PW - M - 2 - logoDims.w,
    M + 2,
    logoDims.w,
    logoDims.h,
    onDark,
  );

  const badgeY = COVER_H * 0.53;
  const titleY = COVER_H * 0.67;
  const subtitleY = COVER_H * 0.78;
  const extraY = COVER_H * 0.88;
  doc.setFont(FONT, "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...(onDark ? HEADER_SUB : NAVY));
  doc.text(options.badge.toUpperCase(), PW / 2, badgeY, {
    align: "center",
    charSpace: 1.4,
  });
  doc.setFont(FONT, "bold");
  doc.setFontSize(options.title.length > 24 ? 24 : 30);
  doc.setTextColor(...(onDark ? ([255, 255, 255] as Rgb) : NAVY));
  doc.text(options.title, PW / 2, titleY, { align: "center" });
  doc.setFont(FONT, "normal");
  doc.setFontSize(12);
  doc.setTextColor(...(onDark ? HEADER_SUB : GREY));
  doc.text(fitText(doc, options.subtitle, IW - 20), PW / 2, subtitleY, {
    align: "center",
  });
  if (options.extraLine) {
    doc.setFontSize(9);
    doc.text(fitText(doc, options.extraLine, IW - 20), PW / 2, extraY, {
      align: "center",
    });
  }

  drawCoverDetails(doc, ctx, options);
}

function drawContentHeader(
  doc: jsPDF,
  ctx: PdfContext,
  title: string,
  subtitle?: string,
) {
  const solid = COVER_VARIANT === "solid";
  if (solid) {
    doc.setFillColor(...NAVY);
    doc.rect(M, M, IW, CONTENT_HEADER_H, "F");
    doc.setFillColor(...SECONDARY);
    doc.rect(M, M + CONTENT_HEADER_H - 1.2, 28, 1.2, "F");
  } else if (COVER_VARIANT === "ifnti") {
    doc.setFillColor(...CARD_BG);
    doc.rect(M, M, IW, CONTENT_HEADER_H, "F");
    doc.setFillColor(...ACCENT);
    doc.rect(M, M, IW, 1.5, "F");
    doc.rect(M, M, 2.1, CONTENT_HEADER_H, "F");
    doc.setFillColor(...SECONDARY);
    doc.rect(M, M, 22, 1.5, "F");
    doc.triangle(M + IW, M, M + IW - 12, M, M + IW, M + 6, "F");
    doc.setFillColor(...IFNTI_GREY);
    doc.triangle(
      M,
      M + CONTENT_HEADER_H,
      M + 8,
      M + CONTENT_HEADER_H,
      M,
      M + CONTENT_HEADER_H - 6,
      "F",
    );
  } else if (COVER_VARIANT === "modern") {
    doc.setFillColor(...CARD_BG);
    doc.rect(M, M, IW, CONTENT_HEADER_H, "F");
    doc.setFillColor(...ACCENT);
    doc.rect(M, M, 1.8, CONTENT_HEADER_H, "F");
    doc.setFillColor(...SECONDARY);
    doc.rect(M, M + CONTENT_HEADER_H - 8, 1.8, 8, "F");
  } else {
    doc.setDrawColor(...ACCENT);
    doc.setLineWidth(0.6);
    doc.line(M, M + CONTENT_HEADER_H, M + IW, M + CONTENT_HEADER_H);
    doc.setDrawColor(...SECONDARY);
    doc.setLineWidth(1);
    doc.line(M, M + CONTENT_HEADER_H, M + 28, M + CONTENT_HEADER_H);
  }

  const titleY = M + CONTENT_HEADER_H * 0.44;
  const subtitleY = M + CONTENT_HEADER_H * 0.78;
  doc.setFont(FONT, "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(...(solid ? ([255, 255, 255] as Rgb) : NAVY));
  doc.text(fitText(doc, title, 108), M + 4, titleY);
  if (subtitle) {
    doc.setFont(FONT, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...(solid ? HEADER_SUB : GREY));
    doc.text(fitText(doc, subtitle, 108), M + 4, subtitleY);
  }

  const logoH = Math.min(10, CONTENT_HEADER_H - 4);
  const logoY = M + (CONTENT_HEADER_H - logoH) / 2;
  let rightX = M + IW - 4;
  for (const logo of [ctx.logos.company, ctx.logos.school]) {
    if (!logo) continue;
    doc.setFillColor(255, 255, 255);
    if (solid) {
      doc.roundedRect(rightX - 12, logoY, 12, logoH, 1, 1, "F");
    } else {
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.2);
      doc.roundedRect(rightX - 12, logoY, 12, logoH, 1, 1, "FD");
    }
    if (
      drawLogo(doc, logo, {
        x: rightX - 11,
        y: logoY + 1,
        w: 10,
        h: logoH - 2,
      })
    ) {
      rightX -= 14;
    }
  }
  const orgText = [ctx.profile?.school, ctx.profile?.company]
    .map((v) => clean(v))
    .filter(Boolean)
    .join(" · ");
  const available = rightX - (M + 4 + 110);
  if (orgText && available > 24) {
    doc.setFont(FONT, "normal");
    doc.setFontSize(7);
    doc.setTextColor(...(solid ? HEADER_SUB : GREY));
    doc.text(fitText(doc, orgText, available), rightX, subtitleY, {
      align: "right",
    });
  }
}

function drawTocPage(
  doc: jsPDF,
  ctx: PdfContext,
  entries: { label: string; page: number }[],
  subtitle: string,
) {
  drawContentHeader(doc, ctx, "Sommaire", subtitle);
  const titleY = CONTENT_TOP + 14;
  doc.setFont(FONT, "bold");
  doc.setFontSize(22);
  doc.setTextColor(...NAVY);
  doc.text("Sommaire", M, titleY);
  doc.setDrawColor(...ACCENT);
  doc.setLineWidth(0.8);
  doc.line(M, titleY + 4, M + 22, titleY + 4);

  if (!entries.length) return;
  const startY = titleY + 18;
  const maxRowsHeight = BOTTOM - startY;
  const rowPitch = Math.min(12.5, maxRowsHeight / Math.max(1, entries.length));
  const fs = rowPitch < 9 ? 9 : 10.5;
  entries.forEach((entry, index) => {
    const y = startY + index * rowPitch;
    doc.setFillColor(
      ...(STYLE === "ifnti" && index % 3 === 2 ? SECONDARY : NAVY),
    );
    doc.roundedRect(M, y - 5, 7.5, 7.5, 1.2, 1.2, "F");
    doc.setFont(FONT, "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(String(index + 1).padStart(2, "0"), M + 3.75, y, {
      align: "center",
    });

    doc.setFont(FONT, "bold");
    doc.setFontSize(fs);
    doc.setTextColor(...NAVY);
    const label = fitText(doc, entry.label, IW - 34);
    doc.text(label, M + 12, y);
    const labelEnd = M + 12 + doc.getTextWidth(label) + 3;
    const pageLabel = entry.page > 0 ? String(entry.page) : "";
    const pageX = M + IW;
    doc.setFont(FONT, "normal");
    doc.setFontSize(fs);
    doc.setTextColor(...GREY);
    const pageWidth = doc.getTextWidth(pageLabel || "00");
    if (pageX - pageWidth - 4 > labelEnd) {
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.2);
      doc.setLineDashPattern([0.5, 1.6], 0);
      doc.line(labelEnd, y + 0.8, pageX - pageWidth - 3, y + 0.8);
      doc.setLineDashPattern([], 0);
    }
    doc.setFont(FONT, "bold");
    doc.setTextColor(...ACCENT);
    doc.text(pageLabel, pageX, y, { align: "right" });
  });
}

function drawWatermarks(doc: jsPDF, total: number) {
  const text = clean(SETTINGS.watermarkText).toUpperCase();
  if (!text) return;
  const color = mixRgb(GREY, [255, 255, 255], 0.62);
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    doc.setFont(FONT, "bold");
    doc.setFontSize(46);
    doc.setTextColor(...color);
    doc.text(fitText(doc, text, 250), PW / 2, PH / 2 + 12, {
      align: "center",
      angle: 32,
    });
  }
}

function stampFooters(doc: jsPDF, ctx: PdfContext) {
  const total = doc.getNumberOfPages();
  drawWatermarks(doc, total);

  const showFooter = SETTINGS.showFooter;
  const showPageNumbers = SETTINGS.showPageNumbers;
  if (!showFooter && !showPageNumbers) return;
  const customFooter = clean(SETTINGS.footerText);

  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    doc.setFont(FONT, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...GREY);

    if (showFooter) {
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.2);
      doc.line(M, PH - 9, PW - M, PH - 9);
      const leftText =
        customFooter ||
        (page === 1
          ? "rapMake — Journal de stage"
          : SETTINGS.showConfidentiality
            ? "Document confidentiel — rapMake"
            : "rapMake — Journal de stage");
      doc.text(fitText(doc, leftText, customFooter ? 120 : 82), M, PH - 5);
      if (page > 1 && !customFooter) {
        doc.text(fitText(doc, ctx.author, 55), PW / 2, PH - 5, {
          align: "center",
        });
      }
    }

    if (showPageNumbers) {
      doc.text(`Page ${page} / ${total}`, PW - M, PH - 5, { align: "right" });
    }
  }
}

type VisaBox = { label: string; name?: string };

function drawVisaBlock(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  boxes: VisaBox[],
) {
  const gap = 3;
  const boxW = (w - gap * (boxes.length - 1)) / boxes.length;
  const h = 40;
  boxes.forEach((box, index) => {
    const bx = x + index * (boxW + gap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.rect(bx, y, boxW, h, "FD");
    doc.setFillColor(...ACCENT);
    doc.rect(bx, y, boxW, 1.2, "F");
    doc.setFont(FONT, "bold");
    doc.setFontSize(7);
    doc.setTextColor(...GREY);
    doc.text(box.label.toUpperCase(), bx + 4, y + 7, { charSpace: 0.3 });
    doc.setFont(FONT, "bold");
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text(fitText(doc, box.name || "—", boxW - 8), bx + 4, y + 13.5);

    doc.setFont(FONT, "normal");
    doc.setFontSize(7);
    doc.setTextColor(...GREY);
    doc.text("Date", bx + 4, y + 24.5);
    doc.setDrawColor(...LINE);
    doc.line(bx + 15, y + 25, bx + boxW - 4, y + 25);
    doc.text("Signature", bx + 4, y + 35.5);
    doc.line(bx + 23, y + 36, bx + boxW - 4, y + 36);
  });
}

/* -------------------------------- Flow ---------------------------------- */

type PageSetup = {
  ctx: PdfContext;
  title: string;
  subtitle: string;
};

class Flow {
  y = CONTENT_TOP;
  private seenSections = new Set<string>();
  constructor(
    public doc: jsPDF,
    private setup: PageSetup,
    private onSection?: (label: string, page: number) => void,
  ) {}

  newPage() {
    this.doc.addPage();
    drawContentHeader(
      this.doc,
      this.setup.ctx,
      `${this.setup.title} (suite)`,
      this.setup.subtitle,
    );
    this.y = CONTENT_TOP;
  }

  private markSection(label: string) {
    if (!this.onSection || this.seenSections.has(label)) return;
    this.seenSections.add(label);
    this.onSection(label, this.doc.getNumberOfPages());
  }

  noteSection(label: string) {
    this.markSection(label);
  }

  card(label: string, items: Item[]) {
    const doc = this.doc;
    const fs = BODY_FONT;
    const w = IW - 2 * CARD_PAD_X;
    const { rows, lh } = layoutRows(doc, items, w, fs);
    const chrome = CARD_CONTENT_OFFSET + CARD_BOTTOM_PAD;

    if (!rows.length) {
      this.markSection(label);
      const h = chrome + fs * PT * LINE_HEIGHT;
      this.ensure(h);
      const box = card(doc, M, this.y, IW, h, label);
      fitItems(doc, [], box);
      this.y += h + G;
      return;
    }

    let i = 0;
    let first = true;
    while (i < rows.length) {
      const room = BOTTOM - this.y - chrome;
      if (room < lh * 2 && this.y > CONTENT_TOP) {
        this.newPage();
        continue;
      }
      const current = rows[i];
      if (!current) break;
      const start = current.off;
      let j = i;
      while (j < rows.length) {
        const next = rows[j];
        if (!next || next.off - start + lh > room) break;
        j++;
      }
      while (j < rows.length && j - 1 > i) {
        const previous = rows[j - 1];
        if (!previous || !previous.bold || !previous.grey) break;
        j--;
      }
      if (j === i) j = i + 1;
      this.markSection(label);
      const chunk = rows.slice(i, j).map((r) => ({ ...r, off: r.off - start }));
      const last = chunk[chunk.length - 1];
      const h = chrome + (last?.off ?? 0) + lh;
      const box = card(
        doc,
        M,
        this.y,
        IW,
        h,
        first ? label : `${label} (suite)`,
      );
      drawRows(
        doc,
        chunk,
        box.x,
        box.y,
        fs,
        items.some((it) => it.bullet),
        box.w,
      );
      this.y += h + G;
      i = j;
      first = false;
    }
  }

  ensure(h: number) {
    if (this.y + h > BOTTOM) {
      this.newPage();
    }
  }

  infoCard(label: string, pairs: [string, string][], cols = 3) {
    const doc = this.doc;
    const filled = pairs.filter(([, v]) => clean(v));
    if (!filled.length) return;
    this.markSection(label);
    const rowsN = Math.ceil(filled.length / cols);
    const h =
      CARD_CONTENT_OFFSET + rowsN * INFO_ROW_PITCH + CARD_BOTTOM_PAD + 1;
    this.ensure(h);
    const box = card(doc, M, this.y, IW, h, label);
    drawInfoGrid(doc, filled, box, INFO_ROW_PITCH, cols);
    this.y += h + G;
  }

  visa(profile: Profile | null, boxes?: VisaBox[]) {
    if (!SETTINGS.showVisa) return;
    const list: VisaBox[] = boxes ?? [
      { label: "Le stagiaire", name: fullName(profile) },
      { label: "Le maître de stage", name: profile?.supervisor ?? "" },
    ];
    const titleH = 8;
    const totalH = titleH + 40;
    this.ensure(totalH + 4);
    this.markSection("Visas");
    const doc = this.doc;
    doc.setFont(FONT, "bold");
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text("Visas", M, this.y + 4);
    drawVisaBlock(doc, M, this.y + titleH, IW, list);
    this.y += totalH + G;
  }
}

function drawAttachmentPages(
  doc: jsPDF,
  ctx: PdfContext,
  attachments: Attachment[],
  reportDate: string,
) {
  for (const file of attachments) {
    doc.addPage();
    drawContentHeader(
      doc,
      ctx,
      "Pièce jointe",
      `${cap(fmtLong(reportDate))} — ${file.fileName}`,
    );
    const infoRect = { x: M, y: CONTENT_TOP, w: IW, h: 36 };
    const infoBox = card(
      doc,
      infoRect.x,
      infoRect.y,
      infoRect.w,
      infoRect.h,
      "Fichier inclus dans le rapport",
    );
    fitItems(
      doc,
      [
        { text: clean(file.fileName), bold: true },
        {
          text: `${clean(file.fileType || "Fichier")}  ·  ${formatFileSize(file.fileSize)}  ·  Ajouté le ${fmtShort(file.createdAt)}`,
          grey: true,
        },
      ],
      infoBox,
    );

    if (!file.fileType.toLowerCase().startsWith("image/")) {
      const documentBox = card(
        doc,
        M,
        infoRect.y + infoRect.h + G,
        IW,
        BOTTOM - infoRect.y - infoRect.h - G,
        "Document joint",
      );
      fitItems(
        doc,
        [
          {
            text: "Ce document accompagne le rapport. Ouvrez l'application pour le consulter ou le télécharger.",
          },
        ],
        documentBox,
      );
      continue;
    }

    try {
      const buffer = getFileBuffer(file.filePath);
      if (!buffer) continue;

      const imageProps = doc.getImageProperties(buffer);
      const imageRect = {
        x: M,
        y: infoRect.y + infoRect.h + G,
        w: IW,
        h: BOTTOM - infoRect.y - infoRect.h - G,
      };
      const imageBox = card(
        doc,
        imageRect.x,
        imageRect.y,
        imageRect.w,
        imageRect.h,
        "Aperçu",
      );
      const x = imageBox.x;
      const y = imageBox.y;
      const maxW = imageBox.w;
      const maxH = imageBox.h;
      const scale = Math.min(maxW / imageProps.width, maxH / imageProps.height);
      const width = imageProps.width * scale;
      const height = imageProps.height * scale;

      doc.addImage(
        buffer,
        imageProps.fileType,
        x + (maxW - width) / 2,
        y + (maxH - height) / 2,
        width,
        height,
      );
    } catch (error) {
      console.warn("Failed to add image to PDF:", error);
    }
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function startDocumentPages(
  doc: jsPDF,
  ctx: PdfContext,
  coverOptions: CoverOptions,
  tocEntries: { label: string; page: number }[] | null,
  tocSubtitle: string,
  contentTitle: string,
  contentSubtitle: string,
  includeToc = true,
): void {
  if (SETTINGS.showCover) drawCover(doc, ctx, coverOptions);
  if (includeToc && SETTINGS.showToc) {
    if (SETTINGS.showCover) doc.addPage();
    drawTocPage(doc, ctx, tocEntries ?? [], tocSubtitle);
  }
  if (SETTINGS.showCover || (includeToc && SETTINGS.showToc)) doc.addPage();
  drawContentHeader(doc, ctx, contentTitle, contentSubtitle);
}

/* --------------------------- Rapport journalier -------------------------- */

function renderDailyDoc(
  profile: Profile | null,
  report: Report,
  attachments: Attachment[],
  tocEntries: { label: string; page: number }[] | null,
): jsPDF {
  applyRenderSettings(resolvePdfSettings(profile?.pdfSettings));
  const ctx = makeContext(profile);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const author = ctx.author;
  const subtitle = cap(fmtLong(report.reportDate));
  doc.setProperties({
    title: `Rapport journalier - ${report.reportDate}`,
    author,
    creator: "rapMake",
  });

  startDocumentPages(
    doc,
    ctx,
    {
      title: "Rapport journalier",
      subtitle,
      badge: "Rapport de stage",
    },
    tocEntries,
    `Rapport journalier — ${subtitle}`,
    "Rapport journalier",
    subtitle,
  );
  const setup: PageSetup = {
    ctx,
    title: "Rapport journalier",
    subtitle,
  };
  const pageMap = new Map<string, number>();
  const flow = new Flow(doc, setup, (label, page) => pageMap.set(label, page));

  const hours =
    report.startTime && report.endTime
      ? `${report.startTime.slice(0, 5)} – ${report.endTime.slice(0, 5)}`
      : "";
  const info = profileRows(profile).filter(([, v]) => clean(v));

  flow.infoCard("Informations du stage", info);
  flow.infoCard("Date et horaires", [
    ["Date", subtitle],
    ["Horaires", hours || "-"],
  ]);

  flow.card("Mise à jour clé", paraItems(report.keyUpdate));
  flow.card("Résumé du travail", paraItems(report.summary));
  flow.card("Tâches réalisées", bulletItems(report.tasks));
  const techs = (Array.isArray(report.technologies) ? report.technologies : [])
    .map((t) => clean(typeof t === "string" ? t : String(t ?? "")))
    .filter(Boolean);
  flow.card(
    "Technologies utilisées",
    techs.length ? [{ text: techs.join("  •  ") }] : [],
  );
  flow.card("Difficultés rencontrées", paraItems(report.difficulties));
  flow.card("Solutions / apprentissages", paraItems(report.solutions));
  flow.card("Travail prévu pour demain", paraItems(report.tomorrowPlan));
  flow.card("Commentaires", paraItems(report.comments));
  if (report.needsHelp) {
    flow.card("Besoin d'aide", paraItems(report.helpDetails || "Oui"));
  }

  if (attachments.length > 0) {
    flow.noteSection("Pièces jointes");
    drawAttachmentPages(doc, ctx, attachments, report.reportDate);
  }
  flow.visa(profile);
  stampFooters(doc, ctx);
  attachTocEntries(doc, pageMap);
  return doc;
}

export async function generateDailyPdf(
  report: Report,
  profile: Profile | null,
  attachments: Attachment[],
): Promise<Buffer> {
  const firstPass = renderDailyDoc(profile, report, attachments, null);
  const entries = extractTocEntries(firstPass);
  const final = renderDailyDoc(profile, report, attachments, entries);
  return Buffer.from(final.output("arraybuffer"));
}

/* ----------------------------- Rapport hebdo ----------------------------- */

function renderWeeklyDoc(
  profile: Profile | null,
  reports: Report[],
  from: string,
  to: string,
  weekNo: number | undefined,
  allAttachments: Attachment[],
  tocEntries: { label: string; page: number }[] | null,
): jsPDF {
  applyRenderSettings(resolvePdfSettings(profile?.pdfSettings));
  const sorted = [...reports].sort((a, b) =>
    a.reportDate.localeCompare(b.reportDate),
  );
  const ctx = makeContext(profile);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const author = ctx.author;
  const subtitle = `Semaine du ${fmtShort(from)} au ${fmtShort(to)}`;
  doc.setProperties({
    title: `Rapport hebdomadaire - ${from}`,
    author,
    creator: "rapMake",
  });

  startDocumentPages(
    doc,
    ctx,
    {
      title: "Rapport hebdomadaire",
      subtitle,
      badge: "Rapport de stage",
      extraLine:
        weekNo !== undefined && weekNo > 0
          ? `Semaine ${weekNo} du stage`
          : undefined,
    },
    tocEntries,
    `Rapport hebdomadaire — ${subtitle}`,
    "Rapport hebdomadaire",
    subtitle,
  );
  const setup: PageSetup = {
    ctx,
    title: "Rapport hebdomadaire",
    subtitle,
  };
  const pageMap = new Map<string, number>();
  const flow = new Flow(doc, setup, (label, page) => pageMap.set(label, page));

  if (SETTINGS.showStageInfo) {
    flow.infoCard("Informations du stage", [
      ...profileRows(profile),
      ["Semaine de stage", weekNo ? `Semaine ${weekNo}` : ""],
      ["Jours renseignés", `${sorted.length}`],
    ]);
  }

  flow.infoCard("Heures de la semaine", [
    ["Total réalisé", formatHours(totalHoursFromReports(sorted))],
    ["Rapports", `${sorted.length}`],
    ["Période", `${fmtShort(from)} - ${fmtShort(to)}`],
  ]);

  const summaryItems: Item[] = sorted
    .map((r) => ({ r, t: clean(r.keyUpdate) || clean(r.summary) }))
    .filter((x) => x.t)
    .map((x) => ({
      text: `${fmtLong(x.r.reportDate)} : ${x.t}`,
      bullet: true,
    }));
  flow.card("Résumé de la semaine", summaryItems);

  const workItems: Item[] = bulletItems(
    Array.from(
      new Set(sorted.flatMap((r) => (Array.isArray(r.tasks) ? r.tasks : []))),
    ),
  );
  sorted.forEach((r) => {
    if (clean(r.summary)) {
      workItems.push({
        text: cap(fmtLong(r.reportDate)),
        bold: true,
        grey: true,
        gapBefore: 3,
      });
      workItems.push({ text: clean(r.summary), gapBefore: 0.5 });
    }
  });
  flow.card("Travaux réalisés", workItems);

  const techs = Array.from(
    new Set(
      sorted.flatMap((r) =>
        Array.isArray(r.technologies) ? r.technologies : [],
      ),
    ),
  )
    .map((t) => clean(typeof t === "string" ? t : String(t ?? "")))
    .filter(Boolean);
  flow.card(
    "Technologies utilisées",
    techs.length ? [{ text: techs.join("  -  ") }] : [],
  );

  const collect = (k: keyof Report) =>
    sorted
      .filter((r) => clean(r[k] as string))
      .map((r) => `${fmtShort(r.reportDate)} : ${clean(r[k] as string)}`);

  flow.card("Difficultés rencontrées", bulletItems(collect("difficulties")));
  flow.card(
    "Solutions apportées et apprentissages",
    bulletItems(collect("solutions")),
  );

  const last = sorted[sorted.length - 1];
  const plans = collect("tomorrowPlan");
  flow.card(
    "Objectifs de la semaine",
    bulletItems(
      last && clean(last.tomorrowPlan)
        ? [clean(last.tomorrowPlan), ...plans.slice(0, -1)]
        : plans,
    ),
  );

  const images = allAttachments.filter((a) => a.fileType.startsWith("image/"));
  if (images.length > 0) {
    const imageItems: Item[] = images.map((img) => ({
      text: `${img.fileName} (${fmtShort(img.createdAt)})`,
      bullet: true,
    }));
    flow.card("Pièces jointes (images)", imageItems);

    for (const img of images) {
      try {
        const buffer = getFileBuffer(img.filePath);
        if (!buffer) continue;

        const imgProps = doc.getImageProperties(buffer);
        const imgW = imgProps.width;
        const imgH = imgProps.height;

        let w = IW;
        let h = (imgH / imgW) * IW;

        if (h > PH - 2 * M) {
          h = PH - 2 * M;
          w = (imgW / imgH) * h;
        }

        flow.ensure(h + 10);
        doc.addImage(buffer, imgProps.fileType, M, flow.y, w, h);
        flow.y += h + 3;

        doc.setFont(FONT, "italic");
        doc.setFontSize(8);
        doc.setTextColor(...GREY);
        const caption =
          img.fileName.length > 50
            ? img.fileName.slice(0, 47) + "..."
            : img.fileName;
        doc.text(caption, M, flow.y + 4);
        flow.y += 10;
      } catch (e) {
        console.warn("Failed to add image to weekly PDF:", e);
      }
    }
  }

  flow.visa(profile);
  stampFooters(doc, ctx);
  attachTocEntries(doc, pageMap);
  return doc;
}

function attachTocEntries(doc: jsPDF, entries: Map<string, number>) {
  (doc as unknown as { __tocEntries?: Map<string, number> }).__tocEntries =
    entries;
}

/**
 * Relit les marqueurs de sommaire laissés par le premier rendu.
 * Le premier rendu stocke ses entrées dans une propriété non sérialisée.
 */
function extractTocEntries(doc: jsPDF): { label: string; page: number }[] {
  const entries = (doc as unknown as { __tocEntries?: Map<string, number> })
    .__tocEntries;
  if (!entries) return [];
  return Array.from(entries.entries()).map(([label, page]) => ({
    label,
    page,
  }));
}

export async function generateWeeklyPdf(
  reports: Report[],
  profile: Profile | null | undefined,
  from: string,
  to: string,
  weekNo?: number,
  allAttachments: Attachment[] = [],
): Promise<Buffer> {
  const firstPass = renderWeeklyDoc(
    profile ?? null,
    reports,
    from,
    to,
    weekNo,
    allAttachments,
    null,
  );
  const entries = extractTocEntries(firstPass);
  const final = renderWeeklyDoc(
    profile ?? null,
    reports,
    from,
    to,
    weekNo,
    allAttachments,
    entries,
  );
  return Buffer.from(final.output("arraybuffer"));
}

/* --------------------------- Bilan de stage ----------------------------- */

export type SynthesisData = {
  from: string | null;
  to: string | null;
  reportCount: number;
  weeksCount: number;
  totalHours: number;
  tasks: { value: string; count: number }[];
  technologies: { value: string; count: number }[];
  difficulties: { date: string; text: string }[];
  solutions: { date: string; text: string }[];
  timeline: { date: string; keyUpdate: string; summary: string }[];
  documents: {
    total: number;
    valide: number;
    enCours: number;
    aFaire: number;
    items: Pick<StageDocument, "name" | "category" | "status" | "dueDate">[];
  };
  milestones: {
    total: number;
    termines: number;
    items: Pick<StageMilestone, "title" | "status" | "progress" | "dueDate">[];
  };
};

function renderSynthesisDoc(
  profile: Profile | null,
  data: SynthesisData,
  tocEntries: { label: string; page: number }[] | null,
): jsPDF {
  applyRenderSettings(resolvePdfSettings(profile?.pdfSettings));
  const ctx = makeContext(profile);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const author = ctx.author;
  const period =
    data.from && data.to
      ? `Du ${fmtShort(data.from)} au ${fmtShort(data.to)}`
      : data.from
        ? `À partir du ${fmtShort(data.from)}`
        : data.to
          ? `Jusqu'au ${fmtShort(data.to)}`
          : "Sur toute la durée du stage";
  doc.setProperties({
    title: `Bilan de stage${data.from ? ` - ${data.from}` : ""}`,
    author,
    creator: "rapMake",
  });

  startDocumentPages(
    doc,
    ctx,
    {
      title: "Bilan de stage",
      subtitle: period,
      badge: "Synthèse de stage",
      extraPairs: [["Période couverte", period]],
    },
    tocEntries,
    `Bilan de stage — ${period}`,
    "Bilan de stage",
    period,
  );
  const setup: PageSetup = { ctx, title: "Bilan de stage", subtitle: period };
  const pageMap = new Map<string, number>();
  const flow = new Flow(doc, setup, (label, page) => pageMap.set(label, page));

  flow.infoCard("Informations du stage", profileRows(profile));

  const targetHours = profile?.targetHours ?? null;
  const remaining =
    targetHours !== null ? Math.max(0, targetHours - data.totalHours) : null;
  const completion =
    targetHours && targetHours > 0
      ? Math.min(100, Math.round((data.totalHours / targetHours) * 100))
      : null;
  flow.infoCard("Chiffres clés", [
    ["Rapports rédigés", String(data.reportCount)],
    ["Semaines couvertes", String(data.weeksCount)],
    ["Heures réalisées", formatHours(data.totalHours)],
    ["Objectif d'heures", targetHours ? formatHours(targetHours) : ""],
    ["Reste à réaliser", remaining !== null ? formatHours(remaining) : ""],
    ["Progression horaire", completion !== null ? `${completion} %` : ""],
    ["Période couverte", period],
    ["Documents validés", `${data.documents.valide} / ${data.documents.total}`],
    [
      "Jalons terminés",
      `${data.milestones.termines} / ${data.milestones.total}`,
    ],
  ]);

  const summaryText =
    data.reportCount > 0
      ? `Ce bilan couvre ${data.reportCount} rapport${data.reportCount > 1 ? "s" : ""} de stage représentant ${formatHours(data.totalHours)} de travail sur ${data.weeksCount} semaine${data.weeksCount > 1 ? "s" : ""}. ${
          data.technologies.length
            ? `Les technologies principalement mobilisées sont : ${data.technologies
                .slice(0, 6)
                .map((item) => item.value)
                .join(", ")}.`
            : ""
        } ${data.documents.total ? `${data.documents.valide} document${data.documents.valide > 1 ? "s" : ""} administratif${data.documents.valide > 1 ? "s" : ""} sur ${data.documents.total} ${data.documents.valide > 1 ? "sont validés" : "est validé"}.` : ""}`
      : "Aucun rapport n'a encore été rédigé sur la période sélectionnée.";
  flow.card("Synthèse générale", [{ text: summaryText }]);

  flow.card(
    "Missions et tâches réalisées",
    data.tasks.map((task) => ({
      text: `${task.value} — ${task.count} jour${task.count > 1 ? "s" : ""}`,
      bullet: true,
    })),
  );
  flow.card(
    "Technologies utilisées",
    data.technologies.map((tech) => ({
      text: `${tech.value} — ${tech.count} rapport${tech.count > 1 ? "s" : ""}`,
      bullet: true,
    })),
  );
  flow.card(
    "Difficultés rencontrées",
    data.difficulties.map((item) => ({
      text: `${fmtShort(item.date)} : ${item.text}`,
      bullet: true,
    })),
  );
  flow.card(
    "Solutions apportées et apprentissages",
    data.solutions.map((item) => ({
      text: `${fmtShort(item.date)} : ${item.text}`,
      bullet: true,
    })),
  );
  flow.card(
    "Chronologie du stage",
    data.timeline.map((item) => ({
      text: `${fmtLong(item.date)}${item.keyUpdate ? ` — ${item.keyUpdate}` : item.summary ? ` — ${item.summary}` : ""}`,
      bullet: true,
    })),
  );
  flow.card(
    "Documents administratifs",
    data.documents.items.map((docItem) => ({
      text: `${docItem.name} [${DOCUMENT_CATEGORY_LABEL[docItem.category] ?? docItem.category} · ${DOCUMENT_STATUS_LABEL[docItem.status] ?? docItem.status}${docItem.dueDate ? ` · échéance ${fmtShort(docItem.dueDate)}` : ""}]`,
      bullet: true,
    })),
  );
  flow.card(
    "Jalons et livrables",
    data.milestones.items.map((milestone) => ({
      text: `${milestone.title} — ${milestone.progress}% (${MILESTONE_STATUS_LABEL[milestone.status] ?? milestone.status}${milestone.dueDate ? `, échéance ${fmtShort(milestone.dueDate)}` : ""})`,
      bullet: true,
    })),
  );
  flow.visa(profile);
  stampFooters(doc, ctx);
  attachTocEntries(doc, pageMap);
  return doc;
}

export async function generateSynthesisPdf(
  data: SynthesisData,
  profile: Profile | null,
): Promise<Buffer> {
  const firstPass = renderSynthesisDoc(profile, data, null);
  const entries = extractTocEntries(firstPass);
  const final = renderSynthesisDoc(profile, data, entries);
  return Buffer.from(final.output("arraybuffer"));
}

/* ------------------------- Relevé mensuel d'heures ----------------------- */

function renderTimesheetDoc(
  timesheet: Timesheet,
  profile: Profile | null,
): jsPDF {
  applyRenderSettings(resolvePdfSettings(profile?.pdfSettings));
  const ctx = makeContext(profile);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const author = ctx.author;
  const monthText = cap(timesheet.label);
  doc.setProperties({
    title: `Relevé mensuel d'heures - ${timesheet.month}`,
    author,
    creator: "rapMake",
  });

  startDocumentPages(
    doc,
    ctx,
    {
      title: "Relevé mensuel d'heures",
      subtitle: monthText,
      badge: "Relevé de présence",
    },
    null,
    "",
    "Relevé de présence",
    monthText,
    false,
  );
  const setup: PageSetup = {
    ctx,
    title: "Relevé de présence",
    subtitle: monthText,
  };
  const flow = new Flow(doc, setup);

  if (SETTINGS.showStageInfo) {
    flow.infoCard("Cadre du stage", [
      ...profileRows(profile).slice(0, 7),
      ["Mois", monthText],
      [
        "Durée hebdomadaire",
        profile?.weeklyHours ? `${profile.weeklyHours} h` : "",
      ],
    ]);
  }

  // Tableau du relevé mensuel.
  const columns: { label: string; width: number; key: string }[] = [
    { label: "Date", width: 22, key: "date" },
    { label: "Jour", width: 24, key: "weekday" },
    { label: "Statut", width: 44, key: "status" },
    { label: "Horaires", width: 26, key: "schedule" },
    { label: "Heures", width: 18, key: "hours" },
    { label: "Observations", width: IW - 22 - 24 - 44 - 26 - 18, key: "note" },
  ];
  const headerH = TABLE_HEADER_H;
  const rowH = TABLE_ROW_H;

  const drawTableHeader = () => {
    const y = flow.y;
    doc.setFillColor(...NAVY);
    doc.rect(M, y, IW, headerH, "F");
    let x = M;
    doc.setFont(FONT, "bold");
    doc.setFontSize(Math.max(6.6, TABLE_FONT - 0.5));
    doc.setTextColor(255, 255, 255);
    for (const col of columns) {
      doc.text(col.label.toUpperCase(), x + 2, y + headerH * 0.65, {
        charSpace: 0.2,
      });
      x += col.width;
    }
    flow.y = y + headerH;
  };

  drawTableHeader();
  timesheet.rows.forEach((row, index) => {
    if (flow.y + rowH > BOTTOM) {
      flow.newPage();
      drawTableHeader();
    }
    const y = flow.y;
    if (index % 2 === 1) {
      doc.setFillColor(...CARD_BG);
      doc.rect(M, y, IW, rowH, "F");
    }
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.15);
    doc.line(M, y + rowH, M + IW, y + rowH);
    let x = M;
    const schedule =
      row.startTime && row.endTime ? `${row.startTime} – ${row.endTime}` : "—";
    const values: Record<string, string> = {
      date: fmtShort(row.date),
      weekday: cap(row.weekday),
      status: row.label,
      schedule,
      hours: row.hours > 0 ? formatHours(row.hours) : "—",
      note: row.note ?? "",
    };
    for (const col of columns) {
      doc.setFont(
        FONT,
        col.key === "status" || col.key === "hours" ? "bold" : "normal",
      );
      doc.setFontSize(TABLE_FONT);
      if (row.isAbsent) {
        doc.setTextColor(...GREY);
      } else if (col.key === "hours" && row.hours > 0) {
        doc.setTextColor(...ACCENT);
      } else {
        doc.setTextColor(...TEXT);
      }
      const value = values[col.key] ?? "";
      doc.text(fitText(doc, value, col.width - 3), x + 2, y + rowH * 0.67);
      x += col.width;
    }
    flow.y = y + rowH;
  });
  flow.y += G;

  flow.infoCard("Totaux du mois", [
    ["Jours travaillés", String(timesheet.totals.workedDays)],
    ["Jours en télétravail", String(timesheet.totals.remoteDays)],
    ["Absences / congés / fériés", String(timesheet.totals.absentDays)],
    ["Heures réalisées", formatHours(timesheet.totals.hours)],
    ["Rapports renseignés", String(timesheet.totals.reportCount)],
    [
      "Objectif d'heures du stage",
      profile?.targetHours ? formatHours(profile.targetHours) : "",
    ],
  ]);

  flow.visa(profile, [
    { label: "Le stagiaire", name: fullName(profile) },
    { label: "Le maître de stage", name: profile?.supervisor ?? "" },
    { label: "Le tuteur pédagogique", name: profile?.pedagogicalTutor ?? "" },
  ]);
  stampFooters(doc, ctx);
  return doc;
}

export async function generateTimesheetPdf(
  timesheet: Timesheet,
  profile: Profile | null,
): Promise<Buffer> {
  const doc = renderTimesheetDoc(timesheet, profile);
  return Buffer.from(doc.output("arraybuffer"));
}
