import { jsPDF } from "jspdf";
import { getFileBuffer } from "../storage/fileStorage";
import type { Report, Profile, Attachment } from "../db/schema";

const NAVY: [number, number, number] = [27, 42, 65];
const ACCENT: [number, number, number] = [47, 75, 124];
const TEXT: [number, number, number] = [34, 43, 56];
const GREY: [number, number, number] = [107, 117, 133];
const CARD_BG: [number, number, number] = [245, 247, 250];
const LINE: [number, number, number] = [203, 210, 220];
const CHIP_BG: [number, number, number] = [227, 233, 243];
const CHIP_BORDER: [number, number, number] = [185, 197, 218];
const HEADER_SUB: [number, number, number] = [201, 211, 227];

const AUTHOR = "ADJEBADJA ABDOUL-CHAKOUR";
const PW = 210;
const PH = 297;
const M = 12;
const G = 3.5;
const IW = PW - 2 * M;
const HALF = (IW - G) / 2;
const HEADER_H = 26;
const PT = 0.3528;

const DAILY_WEIGHTS = {
  profile: 2.4,
  datetime: 1.15,
  keyUpdate: 2.4,
  summary: 2.9,
  tasksTech: 2.2,
  diffSol: 2.5,
  tomorrowComments: 2.5,
  help: 1.2,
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
  return new Date(dateStr + "T00:00:00").toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function fmtShort(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d + "T00:00:00") : d;
  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function fullName(p?: Profile | null): string {
  return [p?.firstName, p?.lastName].filter(Boolean).join(" ");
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
};
type Box = { x: number; y: number; w: number; h: number };

function layoutRows(
  doc: jsPDF,
  items: Item[],
  w: number,
  fs: number,
): { rows: Row[]; height: number; lh: number } {
  const lh = fs * PT * 1.5;
  const rows: Row[] = [];
  let off = 0;
  items.forEach((it, idx) => {
    doc.setFont("helvetica", it.bold ? "bold" : "normal");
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
      });
      off += lh;
    });
  });
  return { rows, height: off, lh };
}

function drawRows(
  doc: jsPDF,
  rows: Row[],
  x: number,
  y: number,
  fs: number,
  bulletIndent: boolean,
) {
  rows.forEach((r) => {
    const base = y + r.off + fs * PT;
    doc.setFont("helvetica", r.bold ? "bold" : "normal");
    doc.setFontSize(fs);
    doc.setTextColor(...(r.grey ? GREY : TEXT));
    if (r.bullet) {
      doc.setFillColor(...ACCENT);
      doc.circle(x + 1.2, base - fs * PT * 0.35, 0.8, "F");
    }
    doc.text(r.t, x + (bulletIndent ? 5 : 0), base);
  });
}

function header(doc: jsPDF, title: string, sub?: string) {
  doc.setFillColor(...NAVY);
  doc.rect(M, M, IW, HEADER_H, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text(title, M + 7, M + 13.4);
  if (sub) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(...HEADER_SUB);
    doc.text(sub, M + 7, M + 20.5);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(AUTHOR, M + IW - 7, M + 13.4, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...HEADER_SUB);
  doc.text("Rapports de stage", M + IW - 7, M + 19.4, { align: "right" });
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
  doc.rect(x, y, w, h, "FD");
  doc.setFillColor(...ACCENT);
  doc.rect(x, y, 1, h, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...GREY);
  doc.text(label.toUpperCase(), x + 5.5, y + 7, { charSpace: 0.3 });
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.2);
  doc.line(x + 5.5, y + 10, x + w - 5, y + 10);
  return { x: x + 5.5, y: y + 13, w: w - 10.5, h: h - 17 };
}

function fitItems(doc: jsPDF, items: Item[], box: Box) {
  if (!items.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9.5);
    doc.setTextColor(...GREY);
    doc.text("Non renseigné", box.x, box.y + 9.5 * PT);
    return;
  }
  const hasBullet = items.some((i) => i.bullet);
  let fs = 10.5;
  let res = layoutRows(doc, items, box.w, fs);
  while (res.height > box.h && fs > 8.5) {
    fs -= 0.5;
    res = layoutRows(doc, items, box.w, fs);
  }
  if (res.height > box.h) {
    const keep = res.rows.filter((r) => r.off + res.lh <= box.h);
    const last = keep[keep.length - 1];
    if (last) {
      doc.setFont("helvetica", last.bold ? "bold" : "normal");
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
  drawRows(doc, res.rows, box.x, box.y, fs, hasBullet);
}

function paraItems(text?: string | null): Item[] {
  const t = clean(text);
  return t ? [{ text: t }] : [];
}

function bulletItems(list: string[]): Item[] {
  return list
    .map((t) => clean(t))
    .filter(Boolean)
    .map((text) => ({ text, bullet: true }));
}

function drawChips(doc: jsPDF, techs: string[], box: Box) {
  const list = techs.map((t) => clean(t)).filter(Boolean);
  if (!list.length) return fitItems(doc, [], box);
  const fs = 9.5;
  const chipH = 6.5;
  const gap = 2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(fs);
  let cx = box.x;
  let cy = box.y + 0.5;
  for (const t of list) {
    const label = doc.getTextWidth(t) + 7 > box.w ? t.slice(0, 18) + "..." : t;
    const cw = Math.min(doc.getTextWidth(label) + 7, box.w);
    if (cx + cw > box.x + box.w && cx > box.x) {
      cx = box.x;
      cy += chipH + gap;
    }
    if (cy + chipH > box.y + box.h + 3) break;
    doc.setFillColor(...CHIP_BG);
    doc.setDrawColor(...CHIP_BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(cx, cy, cw, chipH, 1.2, 1.2, "FD");
    doc.setTextColor(...NAVY);
    doc.text(label, cx + 3.5, cy + chipH / 2 + fs * PT * 0.34);
    cx += cw + gap;
  }
}

function drawInfoGrid(
  doc: jsPDF,
  pairs: [string, string][],
  box: Box,
  rowPitch = 9,
) {
  const cols = 3;
  const cw = box.w / cols;
  pairs.forEach(([k, v], i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = box.x + col * cw;
    const y = box.y + row * rowPitch;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...GREY);
    doc.text(k.toUpperCase(), x, y + 1.5, { charSpace: 0.2 });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    const full = clean(v);
    let t = full;
    while (t.length > 1 && doc.getTextWidth(t) > cw - 4) t = t.slice(0, -1);
    if (t !== full) t = t.slice(0, -2) + "...";
    doc.text(t, x, y + 6);
  });
}

function valueCell(doc: jsPDF, value: string, x: number, y: number, h: number) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text(value || "-", x + 5.5, y + h - 5.5);
}

function profileRows(p?: Profile | null): [string, string][] {
  return [
    ["Stagiaire", fullName(p)],
    ["Entreprise", p?.company ?? ""],
    ["Service", p?.service ?? ""],
    ["Maître de stage", p?.supervisor ?? ""],
    ["Projet", p?.project ?? ""],
    [
      "Période de stage",
      p?.startDate && p?.endDate
        ? `${fmtShort(p.startDate)} - ${fmtShort(p.endDate)}`
        : "",
    ],
  ];
}

function drawAttachmentPages(
  doc: jsPDF,
  attachments: Attachment[],
  reportDate: string,
) {
  for (const file of attachments) {
    doc.addPage();
    header(doc, "Pièce jointe", cap(fmtLong(reportDate)));
    const infoRect = { x: M, y: M + HEADER_H + G, w: IW, h: 36 };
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
        PH - M - infoRect.y - infoRect.h - G,
        "Document joint",
      );
      fitItems(
        doc,
        [
          {
            text: "Ce document accompagne le rapport. Ouvrez l’application pour le consulter ou le télécharger.",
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
        h: PH - M - infoRect.y - infoRect.h - G,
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

type Cell = {
  label: string;
  draw: (
    box: Box,
    rect: { x: number; y: number; w: number; h: number },
  ) => void;
};
type GridRow = { weight: number; cells: Cell[] };

function drawGrid(doc: jsPDF, rows: GridRow[], startY: number) {
  const gaps = G * (rows.length - 1);
  const avail = PH - M - startY - gaps;
  const total = rows.reduce((s, r) => s + r.weight, 0);
  let y = startY;
  rows.forEach((row) => {
    const h = (avail * row.weight) / total;
    const w = row.cells.length === 1 ? IW : HALF;
    row.cells.forEach((c, i) => {
      const x = M + i * (HALF + G);
      const box = card(doc, x, y, w, h, c.label);
      c.draw(box, { x, y, w, h });
    });
    y += h + G;
  });
}

export async function generateDailyPdf(
  report: Report,
  profile: Profile | null,
  attachments: Attachment[],
): Promise<Buffer> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({
    title: `Rapport journalier - ${report.reportDate}`,
    author: AUTHOR,
  });

  header(doc, "Rapport journalier", cap(fmtLong(report.reportDate)));

  const hours =
    report.startTime && report.endTime
      ? `${report.startTime.slice(0, 5)} – ${report.endTime.slice(0, 5)}`
      : "";
  const info = profileRows(profile).filter(([, v]) => clean(v));
  const rows: GridRow[] = [];

  if (info.length) {
    rows.push({
      weight: DAILY_WEIGHTS.profile,
      cells: [
        {
          label: "Informations du stage",
          draw: (b) => drawInfoGrid(doc, info, b),
        },
      ],
    });
  }
  rows.push({
    weight: DAILY_WEIGHTS.datetime,
    cells: [
      {
        label: "Date",
        draw: (_b, r0) =>
          valueCell(doc, cap(fmtLong(report.reportDate)), r0.x, r0.y, r0.h),
      },
      {
        label: "Horaires",
        draw: (_b, r0) => valueCell(doc, hours, r0.x, r0.y, r0.h),
      },
    ],
  });
  rows.push({
    weight: DAILY_WEIGHTS.keyUpdate,
    cells: [
      {
        label: "Mise à jour clé",
        draw: (b) => fitItems(doc, paraItems(report.keyUpdate), b),
      },
    ],
  });
  rows.push({
    weight: DAILY_WEIGHTS.summary,
    cells: [
      {
        label: "Résumé du travail",
        draw: (b) => fitItems(doc, paraItems(report.summary), b),
      },
    ],
  });
  rows.push({
    weight: DAILY_WEIGHTS.tasksTech,
    cells: [
      {
        label: "Tâches réalisées",
        draw: (b) => fitItems(doc, bulletItems(report.tasks), b),
      },
      {
        label: "Technologies utilisées",
        draw: (b) => drawChips(doc, report.technologies, b),
      },
    ],
  });
  rows.push({
    weight: DAILY_WEIGHTS.diffSol,
    cells: [
      {
        label: "Difficultés rencontrées",
        draw: (b) => fitItems(doc, paraItems(report.difficulties), b),
      },
      {
        label: "Solutions / apprentissages",
        draw: (b) => fitItems(doc, paraItems(report.solutions), b),
      },
    ],
  });
  rows.push({
    weight: DAILY_WEIGHTS.tomorrowComments,
    cells: [
      {
        label: "Travail prévu pour demain",
        draw: (b) => fitItems(doc, paraItems(report.tomorrowPlan), b),
      },
      {
        label: "Commentaires",
        draw: (b) => fitItems(doc, paraItems(report.comments), b),
      },
    ],
  });
  if (report.needsHelp) {
    rows.push({
      weight: DAILY_WEIGHTS.help,
      cells: [
        {
          label: "Besoin d'aide",
          draw: (b) => fitItems(doc, paraItems(report.helpDetails || "Oui"), b),
        },
      ],
    });
  }
  drawGrid(doc, rows, M + HEADER_H + G);
  if (attachments.length > 0) {
    drawAttachmentPages(doc, attachments, report.reportDate);
  }
  return Buffer.from(doc.output("arraybuffer"));
}

class Flow {
  y = M + HEADER_H + G;
  constructor(public doc: jsPDF) {}

  card(label: string, items: Item[]) {
    const doc = this.doc;
    const fs = 10;
    const w = IW - 10.5;
    const { rows, lh } = layoutRows(doc, items, w, fs);
    const chrome = 13 + 4;

    if (!rows.length) {
      const h = chrome + 5;
      this.ensure(h);
      const box = card(doc, M, this.y, IW, h, label);
      fitItems(doc, [], box);
      this.y += h + G;
      return;
    }

    let i = 0;
    let first = true;
    while (i < rows.length) {
      const room = PH - M - this.y - chrome;
      if (room < lh * 2 && this.y > M + 1) {
        doc.addPage();
        this.y = M;
        continue;
      }
      const start = rows[i].off;
      let j = i;
      while (j < rows.length && rows[j].off - start + lh <= room) j++;
      while (
        j < rows.length &&
        j - 1 > i &&
        rows[j - 1].bold &&
        rows[j - 1].grey
      )
        j--;
      if (j === i) j = i + 1;
      const chunk = rows.slice(i, j).map((r) => ({ ...r, off: r.off - start }));
      const h = chrome + chunk[chunk.length - 1].off + lh;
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
      );
      this.y += h + G;
      i = j;
      first = false;
    }
  }

  ensure(h: number) {
    if (this.y + h > PH - M) {
      this.doc.addPage();
      this.y = M;
    }
  }

  infoCard(pairs: [string, string][]) {
    const doc = this.doc;
    const filled = pairs.filter(([, v]) => clean(v));
    if (!filled.length) return;
    const rowsN = Math.ceil(filled.length / 3);
    const h = 13 + rowsN * 9 + 3;
    this.ensure(h);
    const box = card(doc, M, this.y, IW, h, "Informations du stage");
    drawInfoGrid(doc, filled, box);
    this.y += h + G;
  }
}

export async function generateWeeklyPdf(
  reports: Report[],
  profile: Profile | null | undefined,
  from: string,
  to: string,
  weekNo?: number,
  allAttachments: Attachment[] = [],
): Promise<Buffer> {
  const sorted = [...reports].sort((a, b) =>
    a.reportDate.localeCompare(b.reportDate),
  );
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({
    title: `Rapport hebdomadaire - ${from}`,
    author: AUTHOR,
  });

  header(
    doc,
    "Rapport hebdomadaire",
    `Semaine du ${fmtShort(from)} au ${fmtShort(to)}`,
  );
  const f = new Flow(doc);

  f.infoCard([
    ...profileRows(profile),
    ["Semaine de stage", weekNo ? `Semaine ${weekNo}` : ""],
    ["Jours renseignés", `${sorted.length}`],
  ]);

  const summaryItems: Item[] = sorted
    .map((r) => ({ r, t: clean(r.keyUpdate) || clean(r.summary) }))
    .filter((x) => x.t)
    .map((x) => ({
      text: `${fmtLong(x.r.reportDate)} : ${x.t}`,
      bullet: true,
    }));
  f.card("Résumé de la semaine", summaryItems);

  const workItems: Item[] = bulletItems(
    Array.from(new Set(sorted.flatMap((r) => r.tasks))),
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
  f.card("Travaux réalisés", workItems);

  const techs = Array.from(new Set(sorted.flatMap((r) => r.technologies)))
    .map((t) => clean(t))
    .filter(Boolean);
  f.card(
    "Technologies utilisées",
    techs.length ? [{ text: techs.join("  -  ") }] : [],
  );

  const collect = (k: keyof Report) =>
    sorted
      .filter((r) => clean(r[k] as string))
      .map((r) => `${fmtShort(r.reportDate)} : ${clean(r[k] as string)}`);

  f.card("Difficultés rencontrées", bulletItems(collect("difficulties")));
  f.card(
    "Solutions apportées et apprentissages",
    bulletItems(collect("solutions")),
  );

  const last = sorted[sorted.length - 1];
  const plans = collect("tomorrowPlan");
  f.card(
    "Objectifs de la semaine suivante",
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
    f.card("Pièces jointes (images)", imageItems);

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

        f.ensure(h + 10);
        doc.addImage(buffer, imgProps.fileType, M, f.y, w, h);
        f.y += h + 3;

        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(...GREY);
        const caption =
          img.fileName.length > 50
            ? img.fileName.slice(0, 47) + "..."
            : img.fileName;
        doc.text(caption, M, f.y + 4);
        f.y += 10;
      } catch (e) {
        console.warn("Failed to add image to weekly PDF:", e);
      }
    }
  }

  return Buffer.from(doc.output("arraybuffer"));
}
